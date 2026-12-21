import {defineConfig,devices} from '@playwright/test';
import {consent,deployment} from './settings.mjs';
export default defineConfig({
 testDir:'.',testMatch:'deployment.spec.mjs',workers:1,retries:0,timeout:420000,
 reporter:'list',outputDir:'../../tests/results/live-artifacts',
 use:{...devices['Desktop Chrome'],...(consent?{baseURL:deployment()}:{}),trace:'off',screenshot:'off',video:'off'},
});
