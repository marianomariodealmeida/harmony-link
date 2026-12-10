import { chromium } from 'playwright-core';
const browser = await chromium.connectOverCDP('http://127.0.0.1:9333');
const contexts = browser.contexts();
for (const ctx of contexts) {
  for (const p of ctx.pages()) {
    console.log('PAGE', p.url(), '|', await p.title().catch(()=>''));
  }
}
if (!contexts.length || !contexts[0].pages().length) { console.log('NO PAGES'); await browser.close(); process.exit(0); }
const context = contexts[0];
const page = await context.newPage();
await page.goto('https://github.com/', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(2500);
console.log('GH TITLE', await page.title());
console.log('GH URL', page.url());
console.log('GH BODY', (await page.locator('body').innerText()).slice(0,500));
await page.screenshot({ path: 'C:/Users/Mario/Documents/deepseek-harness/default-workspace/harmony-link/tests/gh-current.png' });
const page2 = await context.newPage();
await page2.goto('https://supabase.com/dashboard/org', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page2.waitForTimeout(4500);
console.log('SB TITLE', await page2.title());
console.log('SB URL', page2.url());
console.log('SB BODY', (await page2.locator('body').innerText()).slice(0,900));
await page2.screenshot({ path: 'C:/Users/Mario/Documents/deepseek-harness/default-workspace/harmony-link/tests/sb-current.png' });
await page.close(); await page2.close();
await browser.close();
