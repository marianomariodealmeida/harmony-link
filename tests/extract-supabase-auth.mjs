import { chromium } from 'playwright-core';
import fs from 'node:fs';
const out='/Users/Mario/Documents/deepseek-harness/default-workspace/.secrets';
fs.mkdirSync(out,{recursive:true});
const browser = await chromium.connectOverCDP('http://127.0.0.1:9333');
const context = browser.contexts()[0];
const page = context.pages().find(p=>p.url().includes('supabase.com')) ?? await context.newPage();
let authHeader = null;
let seen = [];
page.on('request', req => {
  if (req.url().startsWith('https://api.supabase.com/')) {
    const h=req.headers();
    seen.push({method:req.method(),url:req.url().split('?')[0], hasAuth: !!h.authorization, authPrefix: h.authorization?.slice(0,12)});
    if (h.authorization && !authHeader) authHeader=h.authorization;
  }
});
await page.goto('https://supabase.com/dashboard/org', {waitUntil:'networkidle', timeout:90000}).catch(()=>{});
await page.waitForTimeout(6000);
console.log('SEEN', JSON.stringify([...new Map(seen.map(x=>[x.url,x])).values()].slice(0,15),null,2));
console.log('AUTH_HEADER_FOUND', !!authHeader, authHeader ? authHeader.slice(0,12) : '');
const keys = await page.evaluate(()=>({local:Object.keys(localStorage), cookie:document.cookie.split(';').map(x=>x.trim().split('=')[0])}));
console.log('STORAGE', JSON.stringify(keys,null,2));
if (authHeader) {
  const token = authHeader.replace(/^Bearer\s+/i,'');
  fs.writeFileSync(`${out}/supabase-dashboard-token.txt`, token, {encoding:'utf8', mode:0o600});
  console.log('TOKEN_SAVED bytes', token.length);
}
await browser.close();
