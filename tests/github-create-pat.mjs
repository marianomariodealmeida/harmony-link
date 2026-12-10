import { chromium } from 'playwright-core';
import fs from 'node:fs';
const base='C:/Users/Mario/Documents/deepseek-harness/default-workspace';
const browser=await chromium.connectOverCDP('http://127.0.0.1:9333');
const context=browser.contexts()[0];
let page=context.pages().find(p=>p.url().includes('github.com/settings/tokens/new')) ?? await context.newPage();
if(!page.url().includes('github.com/settings/tokens/new')) await page.goto('https://github.com/settings/tokens/new',{waitUntil:'networkidle',timeout:60000});
await page.waitForTimeout(1000);
await page.locator('#oauth_access_description').fill('Harmony Link deploy - temporary');
// choose 7 days
await page.getByRole('button',{name:/7 days/i}).first().click();
await page.locator('input[name="oauth_access[scopes][]"][value="public_repo"]').check();
await page.locator('input[name="oauth_access[scopes][]"][value="workflow"]').check();
await page.waitForTimeout(300);
await page.getByRole('button',{name:/Generate token/i}).click();
await page.waitForTimeout(5000);
console.log('URL',page.url());
console.log('TITLE',await page.title());
console.log('BODY_START',(await page.locator('body').innerText()).slice(0,700));
// Extract a 40-char token-like value from code inputs if present, without printing it.
const token=await page.evaluate(()=>{
  const vals=[];
  document.querySelectorAll('input').forEach(i=>{ if(i.value && /^[A-Za-z0-9_]{30,}$/.test(i.value)) vals.push(i.value); });
  document.querySelectorAll('code, .token, [data-testid*="token"]').forEach(e=>{ const t=(e.textContent||'').trim(); if(/^[A-Za-z0-9_]{30,}$/.test(t)) vals.push(t); });
  return vals.find(v=>v.startsWith('ghp_') || v.startsWith('github_pat_')) || null;
});
if(token){
  fs.writeFileSync(`${base}/.secrets/github-token.txt`, token, {encoding:'utf8',mode:0o600});
  console.log('TOKEN_SAVED', token.length);
} else {
  console.log('TOKEN_NOT_FOUND');
  await page.screenshot({path:`${base}/.secrets/pat-result.png`});
}
await browser.close();
