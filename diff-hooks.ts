/**
 * Data Diff hooks: stores command results as snapshots and shows what changed.
 *
 * After each command, the result is saved to ~/.opencli/snapshots/<command-hash>.json.
 * If a previous snapshot exists, a diff summary is printed showing new / removed items.
 */

import { onAfterExecute } from '@jackwener/opencli/registry';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import * as crypto from 'node:crypto';

const SNAPSHOTS_DIR = path.join(os.homedir(), '.opencli', 'snapshots');

/**
 * Create a stable hash key from command + args for snapshot file naming.
 */
function snapshotKey(command: string, args: Record<string, unknown>): string {
  const raw = JSON.stringify({ command, args }, Object.keys(args).sort());
  return crypto.createHash('md5').update(raw).digest('hex').slice(0, 12);
}

/**
 * Compute diff between two arrays of objects by a shared key field.
 * Falls back to JSON string comparison if no common key is found.
 */
function computeDiff(
  prev: unknown[],
  curr: unknown[],
): { added: unknown[]; removed: unknown[] } {
  // Try to find a common identifier field
  const keyFields = ['title', 'name', 'id', 'url', 'link', 'text'];
  let keyField: string | null = null;

  if (curr.length > 0 && typeof curr[0] === 'object' && curr[0] !== null) {
    for (const k of keyFields) {
      if (k in (curr[0] as Record<string, unknown>)) {
        keyField = k;
        break;
      }
    }
  }

  if (keyField) {
    const getKey = (item: unknown) =>
      String((item as Record<string, unknown>)[keyField!] ?? '');
    const prevKeys = new Set(prev.map(getKey));
    const currKeys = new Set(curr.map(getKey));

    const added = curr.filter((item) => !prevKeys.has(getKey(item)));
    const removed = prev.filter((item) => !currKeys.has(getKey(item)));
    return { added, removed };
  }

  // Fallback: JSON string comparison
  const prevSet = new Set(prev.map((i) => JSON.stringify(i)));
  const currSet = new Set(curr.map((i) => JSON.stringify(i)));

  const added = curr.filter((i) => !prevSet.has(JSON.stringify(i)));
  const removed = prev.filter((i) => !currSet.has(JSON.stringify(i)));
  return { added, removed };
}

/**
 * Extract a short label from an item for display.
 */
function itemLabel(item: unknown): string {
  if (typeof item === 'string') return item;
  if (typeof item === 'object' && item !== null) {
    const obj = item as Record<string, unknown>;
    return String(obj.title ?? obj.name ?? obj.text ?? obj.id ?? JSON.stringify(item)).slice(0, 60);
  }
  return String(item);
}

onAfterExecute((ctx, result) => {
  // Only track array results (tables)
  if (!Array.isArray(result) || result.length === 0) return;
  // Skip our own commands
  if (ctx.command.startsWith('data-diff/')) return;

  try {
    fs.mkdirSync(SNAPSHOTS_DIR, { recursive: true });

    const key = snapshotKey(ctx.command, ctx.args);
    const snapshotPath = path.join(SNAPSHOTS_DIR, `${key}.json`);

    // Load previous snapshot
    let prevData: unknown[] | null = null;
    if (fs.existsSync(snapshotPath)) {
      try {
        const raw = fs.readFileSync(snapshotPath, 'utf-8');
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.data)) {
          prevData = parsed.data;
        }
      } catch { /* ignore corrupt snapshots */ }
    }

    // Save current snapshot
    const snapshot = {
      command: ctx.command,
      args: ctx.args,
      timestamp: new Date().toISOString(),
      count: result.length,
      data: result,
    };
    fs.writeFileSync(snapshotPath, JSON.stringify(snapshot, null, 2));

    // Print diff if we have a previous snapshot
    if (prevData) {
      const { added, removed } = computeDiff(prevData, result);

      if (added.length === 0 && removed.length === 0) {
        console.error('\n📊 No changes since last run.');
      } else {
        console.error(`\n📊 Changes since last run:`);
        if (added.length > 0) {
          console.error(`  + ${added.length} new:`);
          for (const item of added.slice(0, 5)) {
            console.error(`    • ${itemLabel(item)}`);
          }
          if (added.length > 5) console.error(`    ... and ${added.length - 5} more`);
        }
        if (removed.length > 0) {
          console.error(`  - ${removed.length} removed:`);
          for (const item of removed.slice(0, 3)) {
            console.error(`    • ${itemLabel(item)}`);
          }
          if (removed.length > 3) console.error(`    ... and ${removed.length - 3} more`);
        }
      }
    } else {
      console.error(`\n📊 Snapshot saved. Run again later to see changes.`);
    }
  } catch {
    // Non-fatal
  }
});
