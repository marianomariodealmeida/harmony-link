import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:4173';
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? '/usr/bin/chromium',
  headless: true,
});
const errors = [];
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(e.message));

await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
assert.match(await page.locator('h1').first().innerText(), /harmonia/i);

for (const route of ['/criar-conta', '/entrar', '/privacidade', '/termos', '/seguranca', '/sobre']) {
  await page.goto(`${BASE}/#${route}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  const body = await page.locator('body').innerText();
  assert.ok(body.length > 300, `Public route ${route} rendered too little content`);
  assert.doesNotMatch(body, /conta de demonstração|ambiente de demonstração|harmony123/i);
}

await browser.close();
assert.deepEqual(errors, [], `Console/page errors: ${errors.join(' | ')}`);
console.log('smoke ok');
