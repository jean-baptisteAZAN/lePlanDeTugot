# Entire

Agent sessions are recorded as checkpoints and linked to the commits they produce.

## Publishing

Checkpoint push policy is `manual`: `git push` does not upload transcripts.

```bash
git push
entire checkpoint list --outgoing   # review what would be published
entire checkpoint push --all
```

The repo is public: anyone can read pushed checkpoints. Secrets are redacted on a
best-effort basis, so review with `entire checkpoint explain <id>` before pushing.

## Useful commands

```bash
entire why src/file.tsx:42          # prompt and session behind a line
entire search "photos firestore"    # search sessions, checkpoints, commits
entire checkpoint explain <sha>     # conversation behind a commit
entire recap --week                 # weekly summary
```
