# opencli-plugin-data-diff

**OpenCLI plugin** that automatically tracks changes between command runs — see what's new since last time.

## What it does

Every time you run an opencli command that returns a list (table), this plugin saves a snapshot. On the next run of the same command with the same arguments, it automatically shows a diff:

```
📊 Changes since last run:
  + 3 new:
    • "New AI framework tops GitHub trending"
    • "Rust 2026 edition announced"
    • "OpenAI releases GPT-5"
  - 1 removed:
    • "Yesterday's top story"
```

No configuration needed — it works with **any** command automatically.

## Install

```bash
opencli plugin install github:ByteYue/opencli-plugin-data-diff
```

## Usage

Just use opencli normally. Diffs appear automatically:

```bash
opencli hackernews top --limit 10    # First run: "Snapshot saved"
# ... some time later ...
opencli hackernews top --limit 10    # Shows what changed!
```

View all stored snapshots:
```bash
opencli data-diff show
opencli data-diff show --command hackernews/top
```

## How it works

- Uses `onAfterExecute` hook to capture command results
- Snapshots stored in `~/.opencli/snapshots/` keyed by command + args hash
- Smart diff using common fields (`title`, `name`, `id`, `url`) for matching
- Falls back to JSON string comparison for unknown schemas

## Requirements

- opencli >= 1.3.0 (lifecycle hooks support)
