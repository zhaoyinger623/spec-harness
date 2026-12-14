#!/usr/bin/env bash
# 确定性爆炸半径门禁（Blast Radius Circuit Breaker）
# 统计本次 git diff 中非测试/非文档代码的改动行数与涉及文件数，超过阈值自动红牌熔断。
#
# 用法：
#   ./scripts/blast-radius-check.sh [目标仓库路径] [最大改动行数，默认80] [最大文件数，默认4] [git_ref]

set -euo pipefail

TARGET_DIR="${1:-.}"
MAX_LINES="${2:-80}"
MAX_FILES="${3:-4}"
DIFF_REF="${4:-}"

if ! git -C "$TARGET_DIR" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "[错误] '$TARGET_DIR' 不是有效的 Git 仓库。" >&2
  exit 2
fi

if [[ -n "$DIFF_REF" ]]; then
  NUMSTAT="$(git -C "$TARGET_DIR" diff --numstat "$DIFF_REF" -- .)"
else
  if git -C "$TARGET_DIR" rev-parse --verify HEAD >/dev/null 2>&1; then
    NUMSTAT="$(git -C "$TARGET_DIR" diff --numstat HEAD -- .)"
  else
    NUMSTAT="$(git -C "$TARGET_DIR" diff --numstat --cached -- .)"
  fi
fi

if [[ -z "$NUMSTAT" ]]; then
  echo "[通过] 爆炸半径检查通过（当前无代码改动）。"
  exit 0
fi

SUMMARY="$(printf '%s\n' "$NUMSTAT" | awk '
  BEGIN { files = 0; lines = 0 }
  {
    add = $1; del = $2; file = $3
    # 跳过二进制文件、Markdown 文档与常见测试文件
    if (add == "-" || del == "-") next
    if (file ~ /\.(md|mdx|txt|lock)$/) next
    if (file ~ /(^|\/)(__tests__|tests?|spec)(\/|$)/) next
    if (file ~ /\.(test|spec)\.[[:alnum:]]+$/) next
    if (file ~ /(Test|Tests|Spec)\.java$/) next
    if (file ~ /(^|\/)test_[^\/]+\.py$/ || file ~ /_test\.py$/) next
    files++
    lines += add + del
    changed[files] = sprintf("  - %s (+%d / -%d)", file, add, del)
  }
  END {
    printf "%d %d\n", files, lines
    for (i = 1; i <= files; i++) print changed[i]
  }
')"

FILE_COUNT="$(printf '%s\n' "$SUMMARY" | head -n 1 | awk '{print $1}')"
LINE_COUNT="$(printf '%s\n' "$SUMMARY" | head -n 1 | awk '{print $2}')"
DETAILS="$(printf '%s\n' "$SUMMARY" | tail -n +2)"

if [[ "$FILE_COUNT" -gt "$MAX_FILES" || "$LINE_COUNT" -gt "$MAX_LINES" ]]; then
  echo "[熔断拦截] 变更爆炸半径超出安全阈值！"
  echo "  非测试代码改动文件数：${FILE_COUNT}（上限：${MAX_FILES}）"
  echo "  非测试代码改动总行数：${LINE_COUNT}（上限：${MAX_LINES}）"
  if [[ -n "$DETAILS" ]]; then
    echo "  涉及文件清单："
    printf '%s\n' "$DETAILS"
  fi
  echo ""
  echo "请停止自动修复并人工确认，避免 AI 偏离根因、顺手重构无关代码。"
  exit 1
fi

echo "[通过] 爆炸半径检查通过（非测试代码：${FILE_COUNT} 个文件 / ${LINE_COUNT} 行，阈值：${MAX_FILES} 文件 / ${MAX_LINES} 行）。"
exit 0
