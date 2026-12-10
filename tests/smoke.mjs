import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:4173';
const artifacts = 'tests/artifacts';
await mkdir(artifacts, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});

const errors = [];
let checks = 0;

function watch(page, label) {
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`${label} CONSOLE: ${message.text()}`);
  });
  page.on('pageerror', (error) => errors.push(`${label} PAGEERROR: ${error.message}`));
}

async function assertNoHorizontalOverflow(page, label) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(overflow <= 1, `${label}: horizontal overflow of ${overflow}px`);
  checks += 1;
}

async function loginDemo(page, label) {
  await page.goto(`${BASE}/#/entrar`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Explorar com uma conta/i }).click();
  await page.getByRole('button', { name: label }).click();
  await page.waitForTimeout(650);
}

async function closeContext(context) {
  await context.close();
}

// ---------------------------------------------------------------------------
// Public routes + desktop landing
// ---------------------------------------------------------------------------
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  watch(page, 'public');
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.getByRole('heading', { level: 1 }).first().waitFor();
  assert.match(await page.locator('h1').first().innerText(), /harmonia/i);
  checks += 1;

  for (const route of ['/criar-conta', '/entrar', '/privacidade', '/termos', '/seguranca', '/sobre', '/musicos/ana-clara-moraes']) {
    await page.goto(`${BASE}/#${route}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(900);
    const body = await page.locator('body').innerText();
    assert.ok(body.length > 300, `Public route ${route} rendered too little content`);
    checks += 1;
  }

  await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
  await page.locator('.step-card').first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  const stepsVisible = await page.locator('.step-card').first().evaluate((element) => getComputedStyle(element.closest('.reveal') ?? element).opacity);
  assert.notEqual(stepsVisible, '0', 'Reveal steps did not become visible');
  checks += 1;
  await closeContext(context);
}

// ---------------------------------------------------------------------------
// Musician flows
// ---------------------------------------------------------------------------
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  const page = await context.newPage();
  watch(page, 'musician');
  await loginDemo(page, /Músico Ana Clara/i);
  assert.ok(page.url().includes('/app/musico'), 'Musician was not routed to dashboard');
  await page.screenshot({ path: `${artifacts}/final-musician-dashboard.png`, fullPage: false });
  checks += 1;

  // Availability
  await page.goto(`${BASE}/#/app/musico/agenda`, { waitUntil: 'networkidle' });
  await page.locator('.calendar-day:has(.calendar-day__label)').first().click();
  await page.locator('.period-row').filter({ hasText: 'Tarde' }).click();
  await page.getByRole('button', { name: /Salvar disponibilidade/i }).click();
  await page.waitForTimeout(350);
  assert.ok((await page.locator('.toast').innerText()).includes('Agenda atualizada'), 'Availability save toast missing');
  checks += 1;

  // Approve a pending invitation
  await page.goto(`${BASE}/#/app/musico/solicitacoes`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /Aprovar convite/i }).first().click();
  await page.getByPlaceholder(/Com alegria/i).fill('Confirmado! Chego com antecedência para o ensaio.');
  await page.getByRole('button', { name: /Sim, eu vou/i }).click();
  await page.waitForTimeout(400);
  assert.ok((await page.locator('.toast').last().innerText()).includes('Presença confirmada'), 'Approval toast missing');
  checks += 1;

  // Redeem voucher
  await page.goto(`${BASE}/#/app/musico/plano`, { waitUntil: 'networkidle' });
  await page.getByPlaceholder('HARMONY-XXXX').fill('HARMONY3');
  await page.getByRole('button', { name: /Resgatar cortesia/i }).click();
  await page.waitForTimeout(350);
  const planText = await page.locator('.page-stack').innerText();
  assert.ok(planText.includes('Plano ativo') || planText.includes('Seu Premium'), 'Voucher did not activate premium');
  checks += 1;

  // Export data (download)
  await page.goto(`${BASE}/#/app/privacidade`, { waitUntil: 'networkidle' });
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /Exportar meus dados/i }).click();
  const download = await downloadPromise;
  assert.match(download.suggestedFilename(), /harmony-link-meus-dados/);
  checks += 1;

  // Privacy deletion request
  await page.getByRole('button', { name: /Solicitar exclusão da conta/i }).click();
  await page.locator('.modal input').fill('EXCLUIR');
  await page.getByRole('button', { name: /Registrar solicitação/i }).click();
  await page.waitForTimeout(300);
  assert.ok((await page.locator('body').innerText()).includes('Exclusão já solicitada'), 'Deletion request not reflected');
  checks += 1;
  await closeContext(context);
}

// ---------------------------------------------------------------------------
// Church flows
// ---------------------------------------------------------------------------
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  watch(page, 'church');
  await loginDemo(page, /Igreja Comunidade da Graça/i);
  assert.ok(page.url().includes('/app/igreja'), 'Church was not routed to dashboard');
  await page.screenshot({ path: `${artifacts}/final-church-dashboard.png`, fullPage: false });
  checks += 1;

  await page.goto(`${BASE}/#/app/igreja/buscar`, { waitUntil: 'networkidle' });
  await page.locator('.search-filters select').first().selectOption('Guitarra');
  await page.waitForTimeout(350);
  assert.ok((await page.locator('.search-results').innerText()).includes('Daniel Rocha'), 'Instrument filter did not find Daniel');
  checks += 1;
  await page.screenshot({ path: `${artifacts}/final-church-search.png`, fullPage: false });

  // Invite through modal
  await page.locator('.search-card').first().getByRole('button', { name: /^Convidar/ }).click();
  await page.locator('.modal textarea').fill('Olá! Gostaríamos de convidar você para o nosso culto de domingo. O ensaio será às 17h.');
  await page.getByRole('button', { name: /Enviar solicitação/i }).click();
  await page.waitForTimeout(350);
  assert.ok((await page.locator('.toast').last().innerText()).includes('Solicitação enviada'), 'Invite toast missing');
  checks += 1;

  // Batch selection is available for the Premium church
  await page.locator('.search-filters__clear').click();
  await page.waitForTimeout(450);
  await page.locator('.search-card .select-check').nth(0).click();
  await page.locator('.search-card .select-check').nth(1).click();
  await page.waitForTimeout(200);
  assert.ok(await page.locator('.batch-bar').isVisible(), 'Batch bar did not appear');
  await page.getByRole('button', { name: /Convidar em lote/i }).click();
  await page.waitForTimeout(250);
  assert.ok(await page.locator('.modal').isVisible(), 'Batch modal did not open');
  await page.getByRole('button', { name: /^Cancelar$/ }).click();
  checks += 1;

  // Favorites list
  await page.goto(`${BASE}/#/app/igreja/favoritos`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);
  assert.ok((await page.locator('body').innerText()).includes('Músicos que já têm'), 'Favorites page missing');
  checks += 1;
  await closeContext(context);
}

// ---------------------------------------------------------------------------
// Admin flows
// ---------------------------------------------------------------------------
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  watch(page, 'admin');
  await loginDemo(page, /Administração/i);
  assert.ok(page.url().includes('/app/admin'), 'Admin was not routed to backoffice');

  await page.goto(`${BASE}/#/app/admin/vouchers`, { waitUntil: 'networkidle' });
  const before = await page.locator('.voucher-table tbody tr').count();
  await page.locator('.generator-form input').nth(1).fill('QA smoke campaign');
  await page.getByRole('button', { name: /Gerar 5 vouchers/i }).click();
  await page.waitForTimeout(400);
  const after = await page.locator('.voucher-table tbody tr').count();
  assert.ok(after >= before + 5, `Voucher table did not grow (${before} -> ${after})`);
  assert.ok(await page.locator('.generated-codes button').first().isVisible(), 'Generated codes not displayed');
  await page.screenshot({ path: `${artifacts}/final-admin-vouchers.png`, fullPage: false });
  checks += 1;

  for (const route of ['/app/admin', '/app/admin/pessoas', '/app/admin/financeiro']) {
    await page.goto(`${BASE}#${route}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(900);
    assert.ok((await page.locator('.app-content').innerText()).length > 200, `Admin route ${route} empty`);
    checks += 1;
  }
  await closeContext(context);
}

// ---------------------------------------------------------------------------
// Hybrid role routing
// ---------------------------------------------------------------------------
{
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  watch(page, 'hybrid');
  await loginDemo(page, /Músico \+ Igreja/i);
  assert.ok(page.url().includes('/escolher-perfil'), 'Hybrid account did not reach profile selection');
  assert.equal(await page.locator('.role-card').count(), 2, 'Hybrid selection should show two role cards');
  await page.locator('.role-card--church').click();
  await page.waitForTimeout(350);
  assert.ok(page.url().includes('/app/igreja'), 'Hybrid church card did not navigate');
  checks += 1;
  await closeContext(context);
}

// ---------------------------------------------------------------------------
// Mobile layout
// ---------------------------------------------------------------------------
{
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  watch(page, 'mobile');
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await assertNoHorizontalOverflow(page, 'mobile landing');
  await page.screenshot({ path: `${artifacts}/final-mobile-landing.png`, fullPage: false });

  await loginDemo(page, /Músico Ana Clara/i);
  await page.waitForTimeout(300);
  await assertNoHorizontalOverflow(page, 'mobile musician');
  assert.ok(await page.locator('.app-bottom-nav').isVisible(), 'Mobile bottom nav not visible');
  assert.ok(await page.locator('.topbar-account__button .avatar').isVisible(), 'Mobile account avatar not visible');
  await page.screenshot({ path: `${artifacts}/final-mobile-dashboard.png`, fullPage: false });

  await page.goto(`${BASE}/#/app/igreja/buscar`, { waitUntil: 'networkidle' }).catch(() => undefined);
  await closeContext(context);
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------
console.log(JSON.stringify({ checks, errors }, null, 2));
await browser.close();

if (errors.length) {
  console.error(`Smoke test failed with ${errors.length} console/page errors.`);
  process.exit(1);
}
console.log(`Smoke test passed: ${checks} checks.`);

