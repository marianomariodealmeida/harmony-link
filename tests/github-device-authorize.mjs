import { chromium } from 'playwright-core';
import fs from 'node:fs';
const base='C:/Users/Mario/Documents/deepseek-harness/default-workspace';
const data=JSON.parse(fs.readFileSync(`${base}/.secrets/github-device.json`,'utf8'));
const code=(data.user_code||'').replace(/-/g,'');
console.log('CODE_LEN', code.length);
const browser=await chromium.connectOverCDP('http://127.0.0.1:9333');
const context=browser.contexts()[0];
let page=context.pages().find(p=>p.url().includes('github.com/login/device'));
if(!page){ page=await context.newPage(); await page.goto(data.verification_uri,{waitUntil:'networkidle',timeout:60000}); }
for(let i=0;i<code.length;i++){
  const inp=page.locator(`input[name="user-code-${i}"]`);
  if(await inp.count()) { await inp.fill(code[i]); }
}
await page.waitForTimeout(500);
await page.keyboard.press('Enter');
await page.waitForTimeout(2500);
console.log('AFTER URL',page.url());
console.log('AFTER TITLE',await page.title());
console.log('AFTER BODY',(await page.locator('body').innerText()).slice(0,1200));
console.log('BUTTONS',JSON.stringify(await page.locator('button, input[type=submit]').evaluateAll(bs=>bs.map(b=>({text:(b.innerText||b.value||'').trim(),name:b.name,type:b.type})).filter(x=>x.text).slice(0,20))));
await page.screenshot({path:`${base}/.secrets/device-after.png`});
await browser.close();
