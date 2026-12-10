import { chromium } from 'playwright-core';
const browser=await chromium.connectOverCDP('http://127.0.0.1:9333');
const context=browser.contexts()[0];
let page=context.pages().find(p=>p.url()==='https://github.com/new');
if(!page){ console.log('new page not found'); process.exit(1); }
page.on('console',m=>{ if(m.type()==='error') console.log('CONSOLE_ERR',m.text().slice(0,300)); });
page.on('response',r=>{ if(r.url().includes('github.com') && r.request().method()==='POST') console.log('POST',r.status(),r.url().slice(0,160)); });
await page.waitForTimeout(1500);
const btn=page.getByRole('button',{name:'Create repository',exact:true});
console.log('BUTTON count',await btn.count(),'disabled',await btn.first().isDisabled());
await btn.first().click();
console.log('clicked');
await page.waitForTimeout(7000);
console.log('FINAL URL',page.url());
console.log('TITLE',await page.title());
console.log('BODY',(await page.locator('body').innerText()).slice(0,500));
await browser.close();
