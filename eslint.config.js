import js from '@eslint/js';
import globals from 'globals';

const HTML_SINKS = '/^(innerHTML|outerHTML|insertAdjacentHTML)$/';
const htmlMessage = '請用 textContent 或 createElement，避免 XSS。';
const writeMessage = 'agent 只能提案，不能寫入預約。寫入由使用者確認後在 server.js 處理。';

export default [
  { ignores: ['node_modules/', 'data/', 'test-results/', 'playwright-report/'] },
  js.configs.recommended,
  { languageOptions: { globals: globals.node } },
  {
    files: ['public/**/*.js'],
    languageOptions: { globals: globals.browser },
    // 不允許用 eslint-disable 註解繞過。
    linterOptions: { noInlineConfig: true },
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: `Identifier[name=${HTML_SINKS}]`, message: htmlMessage },
        { selector: `Literal[value=${HTML_SINKS}]`, message: htmlMessage },
      ],
    },
  },
  {
    files: ['src/agent.js'],
    linterOptions: { noInlineConfig: true },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['**/store.js', '**/server.js'], message: writeMessage },
            { regex: '^(node:)?(fs|child_process)(/.*)?$', message: writeMessage },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        { selector: 'ImportExpression', message: writeMessage },
        { selector: "Identifier[name='addBooking']", message: writeMessage },
        { selector: "Literal[value='addBooking']", message: writeMessage },
      ],
    },
  },
];
