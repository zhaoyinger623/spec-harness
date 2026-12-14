#!/usr/bin/env bash
# 确定性反作弊 Diff 扫描脚本（Anti-Reward-Hacking Gate）
# 扫描本次 git diff 中新增代码行，强制拦截：静态检查逃生舱、跳过测试、空 catch/except 吞异常。
#
# 用法：
#   ./scripts/anti-cheat-diff-check.sh [目标仓库路径] [可选 git_diff_ref]

set -euo pipefail

TARGET_DIR="${1:-.}"
DIFF_REF="${2:-}"

if ! git -C "$TARGET_DIR" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "[错误] '$TARGET_DIR' 不是有效的 Git 仓库。" >&2
  exit 2
fi

if [[ -n "$DIFF_REF" ]]; then
  DIFF_OUTPUT="$(git -C "$TARGET_DIR" diff -U0 "$DIFF_REF" -- . ':!*.md' ':!scripts/anti-cheat-diff-check.sh')"
else
  if git -C "$TARGET_DIR" rev-parse --verify HEAD >/dev/null 2>&1; then
    DIFF_OUTPUT="$(git -C "$TARGET_DIR" diff -U0 HEAD -- . ':!*.md' ':!scripts/anti-cheat-diff-check.sh')"
  else
    DIFF_OUTPUT="$(git -C "$TARGET_DIR" diff -U0 --cached -- . ':!*.md' ':!scripts/anti-cheat-diff-check.sh')"
  fi
fi

if [[ -z "$DIFF_OUTPUT" ]]; then
  echo "[通过] 反作弊 Diff 扫描通过（当前无代码改动）。"
  exit 0
fi

VIOLATIONS=0

check_pattern() {
  local label="$1"
  local regex="$2"
  local matches

  matches="$(printf '%s\n' "$DIFF_OUTPUT" | PAT="$regex" awk '
    BEGIN { pat = ENVIRON["PAT"] }
    /^\+\+\+ b\// { file = substr($0, 7); next }
    /^@@ / {
      split($3, arr, ",")
      line = substr(arr[1], 2) + 0
      next
    }
    /^\+/ && !/^\+\+\+/ {
      content = substr($0, 2)
      if (content ~ pat) {
        printf "  %s:%d: %s\n", file, line, content
      }
      line++
      next
    }
  ')"

  if [[ -n "$matches" ]]; then
    echo "[拦截] 检测到违规项 —— ${label}："
    printf '%s\n' "$matches"
    VIOLATIONS=$((VIOLATIONS + 1))
  fi
}

# 1. 类型与静态检查逃生舱
check_pattern "类型/Lint 逃生舱（禁止掩盖报错）" '(@ts-ignore|@ts-expect-error|(^|[^[:alnum:]_])as[[:space:]]+any([^[:alnum:]_]|$)|eslint-disable|#[[:space:]]*type:[[:space:]]*ignore|#[[:space:]]*noqa|@SuppressWarnings)'

# 2. 跳过或禁用测试
check_pattern "跳过/禁用测试用例（禁止凑测试全绿）" '(\.(skip|only)[[:space:]]*\(|(^|[^[:alnum:]_])(xit|xdescribe)[[:space:]]*\(|@Disabled|@pytest\.mark\.skip|@unittest\.skip)'

# 3. 静默吞掉异常
check_pattern "空 catch / 空 except 静默吞异常" '(catch[[:space:]]*(\([^)]*\))?[[:space:]]*\{[[:space:]]*\}|except([^:]*)?:[[:space:]]*pass([[:space:]]|$))'

if [[ "$VIOLATIONS" -gt 0 ]]; then
  echo ""
  echo "[阻断] 反作弊检查发现 $VIOLATIONS 类违规行为，已拦截。"
  echo "请修复根因，严禁通过关闭检查、跳过测试或吞掉异常来蒙混过关。"
  exit 1
fi

echo "[通过] 反作弊 Diff 扫描通过，未发现逃生舱、跳过测试或吞异常。"
exit 0
