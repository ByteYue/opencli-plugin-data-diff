/**
 * data-diff/show — View stored snapshots and their diffs.
 *
 * Usage:
 *   opencli data-diff show              # list all snapshots
 *   opencli data-diff show --command hackernews/top  # show specific snapshot
 */

import { cli, Strategy } from '@jackwener/opencli/registry';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

const SNAPSHOTS_DIR = path.join(os.homedir(), '.opencli', 'snapshots');

cli({
  site: 'data-diff',
  name: 'show',
  description: 'List stored command snapshots and their metadata',
  browser: false,
  strategy: Strategy.PUBLIC,
  columns: ['command', 'timestamp', 'count', 'file'],
  args: [
    {
      name: 'command',
      type: 'str',
      help: 'Filter by command name (e.g. hackernews/top)',
    },
  ],
  func: async (_page, kwargs) => {
    if (!fs.existsSync(SNAPSHOTS_DIR)) return [];

    const files = fs.readdirSync(SNAPSHOTS_DIR).filter((f) => f.endsWith('.json'));
    const snapshots = [];

    for (const file of files) {
      try {
        const raw = fs.readFileSync(path.join(SNAPSHOTS_DIR, file), 'utf-8');
        const data = JSON.parse(raw);
        if (kwargs.command && data.command !== kwargs.command) continue;
        snapshots.push({
          command: data.command,
          timestamp: data.timestamp,
          count: data.count,
          file,
        });
      } catch { /* skip corrupt */ }
    }

    return snapshots.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  },
});
