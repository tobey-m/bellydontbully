import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
 testDir:'./tests',testMatch:'ui-regression.spec.mjs',timeout:60000,
 retries:0,workers:1,reporter:[['list'],['html',{open:'never'}]],
 use:{trace:'retain-on-failure',screenshot:'only-on-failure'},
 projects:[
  {name:'desktop-chromium',use:{...devices['Desktop Chrome']}},
  {name:'mobile-webkit',use:{...devices['iPhone 13']}},
 ],
});
