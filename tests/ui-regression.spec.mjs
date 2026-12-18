import { test, expect } from '@playwright/test';

const base = process.env.BASE_URL;
if (!base) throw new Error('Set BASE_URL to a preview deployment');
test.use({baseURL:base,locale:'th-TH',serviceWorkers:'block'});

test.beforeEach(async ({page})=>{
  // Read-only smoke tests: block all writes to real Supabase data and RPC.
  await page.route('**/*.supabase.co/**',route=>{
    const request=route.request();
    if (!['GET','HEAD','OPTIONS'].includes(request.method())) return route.abort();
    if (request.url().includes('/rest/v1/cats')) return route.fulfill({json:[{id:1,name:'QA Cat',location:'QA location',lat:18.78,lng:98.98,belly_status:'safe',collar_status:'stray',belly_text:'QA',details:'Read-only test fixture',photo_urls:[],likes_count:0,edit_count:0,translations:{}}]});
    return route.abort();
  });
  await page.goto('/');
  await expect(page.locator('.belly-topbar')).toBeVisible({timeout:30000});
});

test('More menu shows readable install label',async({page})=>{
  await page.locator('.belly-more-button').click();
  await expect(page.locator('.belly-help-panel')).toBeVisible();
  await expect(page.locator('.belly-help-panel .belly-install-trigger > span')).toBeVisible();
  await page.screenshot({path:test.info().outputPath('more-mobile.png')});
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
  await page.screenshot({path:test.info().outputPath('list-mobile.png')});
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
  await page.screenshot({path:test.info().outputPath('add-mobile.png')});
});

test('Approved tokens and mobile viewport',async({page})=>{
  const colors=await page.evaluate(()=>{const s=getComputedStyle(document.documentElement);return ['bg','surface','brand','text','safe','caution','danger'].map(k=>s.getPropertyValue('--color-'+k).trim().toLowerCase());});
  expect(colors).toEqual(['#f2f2ee','#fafaf8','#ff913d','#292925','#52b788','#f4cb43','#e65353']);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
  await page.screenshot({path:test.info().outputPath('map-mobile.png')});
});

 test('PNG icon endpoints return correct dimensions',async({request})=>{
 for (const [path,size] of [['/icons/icon-192.png',192],['/icons/icon-512.png',512],['/icons/icon-maskable-512.png',512],['/apple-icon.png',180]]){
  const response=await request.get(path);expect(response.ok()).toBeTruthy();const b=await response.body();expect(b.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');expect(b.readUInt32BE(16)).toBe(size);expect(b.readUInt32BE(20)).toBe(size);
 }
});

test('Manifest references installable standalone app and mascot icons',async({page,request})=>{
  const manifestHref=await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(manifestHref).toBeTruthy();
  const res=await request.get(manifestHref);
  expect(res.ok()).toBeTruthy();
  const m=await res.json();
  expect(m).toMatchObject({name:'bellydontbully',display:'standalone',start_url:'/',scope:'/',background_color:'#F2F2EE',theme_color:'#F2F2EE'});
  expect(m.icons).toEqual(expect.arrayContaining([
    expect.objectContaining({src:'/icons/icon-192.png',sizes:'192x192'}),
    expect.objectContaining({src:'/icons/icon-512.png',sizes:'512x512'}),
    expect.objectContaining({src:'/icons/icon-maskable-512.png',purpose:'maskable'})
  ]));
});

test('Install event is captured before the More menu opens',async({page})=>{
  await expect.poll(()=>page.evaluate(()=>{
    const event=new Event('beforeinstallprompt',{cancelable:true});
    Object.defineProperties(event,{prompt:{value:async()=>{}},userChoice:{value:Promise.resolve({outcome:'dismissed'})}});
    window.dispatchEvent(event);
    return event.defaultPrevented;
  })).toBe(true);
  await page.locator('.belly-more-button').click();
  await page.locator('.belly-install-trigger').click();
  await expect(page.locator('.belly-install-dialog')).toBeVisible();
  await expect(page.locator('.belly-install-dialog .belly-primary')).toBeVisible();
});

test.describe('Offline PWA shell',()=>{
  test.use({serviceWorkers:'allow'});
  test('Offline navigation shows cached mascot without caching cat data',async({page,context,browserName})=>{
    test.skip(browserName!=='chromium','Service-worker offline behavior is verified in Chromium; actual iOS home-screen mode is a separate device check.');
    await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller)),{timeout:30000}).toBe(true);
    const paths=await page.evaluate(async()=>{
      const keys=await caches.keys();
      const ids=keys.filter(k=>k.startsWith('bellydontbully-offline-'));
      return (await Promise.all(ids.map(async k=>(await (await caches.open(k)).keys()).map(r=>new URL(r.url).pathname)))).flat().sort();
    });
    expect(paths).toEqual(['/icons/icon-192.png','/offline.html']);
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading',{name:'พักแป๊บ ไม่มีอินเทอร์เน็ต'})).toBeVisible();
    await expect.poll(()=>page.locator('main img').evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
    await context.setOffline(false);
  });
});
