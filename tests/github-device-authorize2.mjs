import { chromium } from 'playwright-core';
import fs from 'node:fs';
const base='C:/Users/Mario/Documents/deepseek-harness/default-workspace';
const data=JSON.parse(fs.readFileSync(`${base}/.secrets/github-device.json`,'utf8'));
const code=(data.user_code||'').replace(/-/g,'');
const browser=await chromium.connectOverCDP('http://127.0.0.1:9333');
const context=browser.contexts()[0];
let page=context.pages().find(p=>p.url().includes('github.com/login/device'));
if(!page){ console.log('device page gone'); process.exit(1); }
const inputs=page.locator('input[name^="user-code-"]:visible');
console.log('VISIBLE_INPUTS', await inputs.count());
if(await inputs.count() === 8) {
  for(let i=0;i<8;i++){ await inputs.nth(i).fill(''); await inputs.nth(i).fill(code[i]); }
}
await page.waitForTimeout(300);
await page.keyboard.press('Enter');
await page.waitForTimeout(2500);
console.log('AFTER URL',page.url());
console.log('AFTER TITLE',await page.title());
console.log('AFTER BODY',(await page.locator('body').innerText()).slice(0,1800));
console.log('BUTTONS',JSON.stringify(await page.locator('button, input[type=submit]').evaluateAll(bs=>bs.map(b=>({text:(b.innerText||b.value||'').trim(),name:b.name,type:b.type})).filter(x=>x.text).slice(0,20))));
await page.screenshot({path:`${base}/.secrets/device-after.png`});
await browser.close();
