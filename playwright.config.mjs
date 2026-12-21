import {defineConfig,devices} from '@playwright/test';
const port=Number(process.env.TEST_PORT||4179);
const chromiumLaunch=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE}:{};
export default defineConfig({
 testDir:'./tests/e2e',
 outputDir:'./tests/results/artifacts',
 reporter:[['list'],['html',{outputFolder:'tests/results/report',open:'never'}]],
 timeout:90000,
 expect:{timeout:15000},
 workers:1,
 retries:0,
 use:{
  baseURL:'https://localhost:'+port,ignoreHTTPSErrors:true,trace:'retain-on-failure',headless:true,
 },
 webServer:{env:{GEMINI_API_KEY:'offline-test-key-not-a-real-secret'},command:'npm run build && node --experimental-test-module-mocks tests/support/e2e-server.mjs',url:'https://localhost:'+port,ignoreHTTPSErrors:true,timeout:60000,reuseExistingServer:false},
 projects:[
  {name:'chromium',use:{...devices['Desktop Chrome'],launchOptions:chromiumLaunch}},
  {name:'mobile-chromium',use:{...devices['Pixel 7'],launchOptions:chromiumLaunch}},
  {name:'firefox',use:{...devices['Desktop Firefox']}},
  {name:'webkit',use:{...devices['Desktop Safari']}},
 ],
});
