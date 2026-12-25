// 確認 ESLint 安全規則真的會擋下違規程式碼。
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { ESLint } from 'eslint';

const cwd = fileURLToPath(new URL('..', import.meta.url));
const eslint = new ESLint({ cwd });

async function blocked(filePath, code) {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.some((m) => m.ruleId?.startsWith('no-restricted'));
}

test('public/ 禁止寫入 HTML 字串', async () => {
  for (const code of [
    "document.body.innerHTML = 'x';",
    "document.body['innerHTML'] = 'x';",
    "Object.assign(document.body, { innerHTML: 'x' });",
    "document.body.outerHTML = 'x';",
    "document.body.insertAdjacentHTML('beforeend', 'x');",
    "/* eslint-disable */\ndocument.body.innerHTML = 'x';",
  ]) {
    assert.equal(await blocked('public/app.js', code), true, code);
  }
  assert.equal(await blocked('public/app.js', "document.body.textContent = 'x';"), false);
});

test('src/agent.js 禁止直接寫入預約', async () => {
  for (const code of [
    "import { createStore } from './store.js';\ncreateStore('x');",
    "import { writeFileSync } from 'node:fs';\nwriteFileSync('x', 'y');",
    "import { writeFile } from 'fs/promises';\nawait writeFile('x', 'y');",
    "const store = await import('./store.js');\nstore.list();",
    'export const run = (store) => store.addBooking({});',
    "/* eslint-disable */\nimport { createStore } from './store.js';\ncreateStore('x');",
  ]) {
    assert.equal(await blocked('src/agent.js', code), true, code);
  }
  assert.equal(await blocked('src/server.js', "import { createStore } from './store.js';\ncreateStore('x');"), false);
});
