/**
 * spec-harness 推荐的前端/TypeScript 确定性 ESLint 护栏片段（Flat Config）
 * 用法：在你的新项目或团队项目的 eslint.config.mjs 中按需合入以下规则，
 * 将高频 AI Slop 问题直接下沉为机器报错（信任倒金字塔顶层）。
 */

export const specHarnessEslintRules = {
  // 1. 禁止类型逃生舱（反作弊底线）
  '@typescript-eslint/no-explicit-any': 'error',
  '@typescript-eslint/ban-ts-comment': [
    'error',
    {
      'ts-ignore': true,
      'ts-expect-error': 'allow-with-description',
      'ts-nocheck': true,
    },
  ],
  '@typescript-eslint/no-floating-promises': 'error',

  // 2. 禁止空 catch 吞异常 & 残留调试日志
  'no-empty': ['error', { allowEmptyCatch: false }],
  'no-console': ['warn', { allow: ['warn', 'error'] }],

  // 3. React 副作用防竞态/闭包陷阱（若为 React 项目启用）
  // 'react-hooks/rules-of-hooks': 'error',
  // 'react-hooks/exhaustive-deps': 'error',

  // 4. Vue 响应式与单向数据流保护（若为 Vue 项目启用）
  // 'vue/no-mutating-props': 'error',
  // 'vue/no-ref-as-operand': 'error',
};
