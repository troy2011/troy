const { defineConfig } = require('@playwright/test');
module.exports = defineConfig({ testDir: './tests', testMatch: '**/*.spec.cjs', workers: 1, timeout: 45000,
 use: { locale: 'ja-JP', baseURL: 'http://127.0.0.1:44317',
 storageState: {cookies:[],origins:[{origin:'http://127.0.0.1:44317',localStorage:[{name:'tarot-kingdom-table:first-voyage-intro',value:'1'}]}]} },
 webServer: { command: 'node scripts/playwright-static-server.cjs --port 44317 --root public', port: 44317, reuseExistingServer: false },
});
