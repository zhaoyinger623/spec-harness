#!/usr/bin/env bash
# Attach spec-harness invisibly to any target Git repository using .git/info/exclude.
# Never modifies the target repo's .gitignore or tracked files.
#
# Usage:
#   ./scripts/attach-to-repo.sh /path/to/target-repo

set -euo pipefail

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <path-to-target-git-repo>" >&2
  exit 2
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HARNESS_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
TARGET_REPO="$(cd "$1" && pwd)"

if ! git -C "$TARGET_REPO" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "[ERROR] '$TARGET_REPO' is not a git repository." >&2
  exit 2
fi

EXCLUDE_FILE="$(git -C "$TARGET_REPO" rev-parse --git-path info/exclude)"
if [[ "$EXCLUDE_FILE" != /* ]]; then
  EXCLUDE_FILE="$TARGET_REPO/$EXCLUDE_FILE"
fi
mkdir -p "$(dirname "$EXCLUDE_FILE")"
touch "$EXCLUDE_FILE"

if ! grep -qxF ".ai-local/" "$EXCLUDE_FILE"; then
  {
    echo ""
    echo "# Local spec-harness workspace (ignored locally, never committed)"
    echo ".ai-local/"
  } >> "$EXCLUDE_FILE"
  echo "[OK] Added '.ai-local/' to $EXCLUDE_FILE"
else
  echo "[OK] '.ai-local/' already present in $EXCLUDE_FILE"
fi

mkdir -p "$TARGET_REPO/.ai-local"
ln -sfn "$HARNESS_ROOT" "$TARGET_REPO/.ai-local/spec-harness"
echo "[OK] Linked spec-harness -> $TARGET_REPO/.ai-local/spec-harness"

echo ""
echo "Attached successfully! Your target repo's git status remains completely clean."
echo "Next steps inside '$TARGET_REPO':"
echo "  1. Run adapt-project:   Ask your AI agent to follow .ai-local/spec-harness/skills/adapt-project/SKILL.md"
echo "  2. Run code-review-fix: Ask your AI agent to follow .ai-local/spec-harness/skills/code-review-fix/SKILL.md"
echo "  3. Run anti-cheat gate: .ai-local/spec-harness/scripts/anti-cheat-diff-check.sh ."
