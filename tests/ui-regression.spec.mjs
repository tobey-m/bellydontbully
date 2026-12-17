import { test, expect } from '@playwright/test';

const base = process.env.BASE_URL;
if (!base) throw new Error('Set BASE_URL to a preview deployment');
test.use({baseURL:base,viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,locale:'th-TH'});

test.beforeEach(async ({page})=>{
  // Read-only smoke tests: block all writes to real Supabase data and RPC.
  await page.route('**/*.supabase.co/**',route=>{
    const request=route.request();
    return ['GET','HEAD','OPTIONS'].includes(request.method()) ? route.continue() : route.abort();
  });
  await page.goto('/');
  await expect(page.locator('.belly-topbar')).toBeVisible({timeout:30000});
});

test('More menu shows readable install label',async({page})=>{
  await page.locator('.belly-more-button').click();
  await expect(page.locator('.belly-help-panel')).toBeVisible();
  await expect(page.locator('.belly-help-panel .belly-install-trigger > span')).toBeVisible();
  await page.screenshot({path:'test-results/more-mobile.png'});
  await page.locator('.belly-help-panel > button').last().click();
  await expect(page.locator('.belly-help-panel')).not.toBeVisible();
});

test('List search and aligned names',async({page})=>{
  await page.locator('.belly-list-button').click();
  const list=page.locator('.belly-list-overlay');
  await expect(list).toBeVisible();
  const names=list.locator('.belly-list-cat-name');
  await expect(names.first()).toBeVisible({timeout:30000});
  await expect(names.first()).toHaveCSS('display','block');
  await expect(names.first()).toHaveCSS('text-align','left');
  const search=list.locator('input').first();
  await search.fill('zz-no-cat-qa-123456');
  await expect(names).toHaveCount(0);
  await search.clear();
  await expect(names.first()).toBeVisible();
  await page.screenshot({path:'test-results/list-mobile.png'});
  await names.first().click();
  await expect(page.locator('.belly-cat-sheet')).toBeVisible();
});

test('Add form opens without writing data',async({page})=>{
  const add=page.locator('.belly-bottom-dock > button').last();
  await expect(add).toBeVisible();
  await expect(add.locator('svg')).toHaveCount(1);
  await add.click();
  const form=page.locator('.belly-form-overlay');
  await expect(form).toBeVisible();
  await expect(form.locator('#cat-name')).toBeVisible();
  await form.locator('#cat-name').fill('QA only, never submitted');
  await expect(form.locator('#cat-name')).toHaveValue('QA only, never submitted');
  await page.screenshot({path:'test-results/add-mobile.png'});
});

test('Approved tokens and mobile viewport',async({page})=>{
  const colors=await page.evaluate(()=>{const s=getComputedStyle(document.documentElement);return ['bg','surface','brand','text','safe','caution','danger'].map(k=>s.getPropertyValue('--color-'+k).trim().toLowerCase());});
  expect(colors).toEqual(['#f2f2ee','#fafaf8','#ff913d','#292925','#52b788','#f4cb43','#e65353']);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
  await page.screenshot({path:'test-results/map-mobile.png'});
});
