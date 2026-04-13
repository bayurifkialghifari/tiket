const { addExtra } = require('puppeteer-extra');
const puppeteerCore = require('puppeteer-core');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');

// Apply stealth plugin
const puppeteer = addExtra(puppeteerCore);
puppeteer.use(StealthPlugin());

async function connectToBrowser(debugPort = 9222) {
    try {
        console.log(`Menghubungkan ke Chrome instance di port ${debugPort}...`);
        
        // Membutuhkan node 18+ (karena fetch bawaan) atau Axios, Node JS masa kini sudah ada fetch.
        const response = await fetch(`http://127.0.0.1:${debugPort}/json/version`);
        const data = await response.json();
        const wsEndpoint = data.webSocketDebuggerUrl;
        
        if (!wsEndpoint) {
            throw new Error("Tolong pastikan Chrome berjalan dengan flag --remote-debugging-port=" + debugPort);
        }

        const browser = await puppeteer.connect({
            browserWSEndpoint: wsEndpoint,
            defaultViewport: null // Menjaga ukuran window tetap bawaan user
        });
        
        console.log('✅ Berhasil terhubung ke Google Chrome!');
        return browser;
    } catch (error) {
        console.error('❌ Gagal connect ke Chrome. Apakah Chrome sudah diluncurkan dengan argumen --remote-debugging-port=9222 ?');
        console.error(error.message);
        throw error;
    }
}

module.exports = { connectToBrowser };
