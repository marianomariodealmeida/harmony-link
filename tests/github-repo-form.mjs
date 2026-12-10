import { chromium } from 'playwright-core';
const browser=await chromium.connectOverCDP('http://127.0.0.1:9333');
const context=browser.contexts()[0];
let page=context.pages().find(p=>p.url().includes('github.com/login/device'));
if(page){
  const cancel=page.locator('button[name="authorize"]').filter({hasText:'Cancel'});
  if(await cancel.count()) await cancel.first().click();
  await page.waitForTimeout(1000);
}
const repo=await context.newPage();
await repo.goto('https://github.com/new',{waitUntil:'networkidle',timeout:60000});
await repo.waitForTimeout(1500);
console.log('REPO URL',repo.url());
console.log('REPO TITLE',await repo.title());
console.log('INPUTS',JSON.stringify(await repo.locator('input, select, textarea').evaluateAll(ins=>ins.map(i=>({name:i.name,id:i.id,type:i.type,placeholder:i.placeholder,value:i.value,checked:i.checked})).slice(0,30))));
console.log('BUTTONS',JSON.stringify(await repo.locator('button').evaluateAll(bs=>bs.map(b=>({text:b.innerText.trim(),name:b.name,type:b.type})).filter(x=>x.text).slice(0,20))));
console.log('BODY',(await repo.locator('body').innerText()).slice(0,1200));
await repo.screenshot({path:'C:/Users/Mario/Documents/deepseek-harness/default-workspace/.secrets/repo-new.png'});
await browser.close();
