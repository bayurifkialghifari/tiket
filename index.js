const { connectToBrowser } = require('./src/browser');
const LoketBot = require('./src/bot');
const config = require('./src/config');
const readline = require('readline');

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

const question = (query) => new Promise(resolve => rl.question(query, resolve));

async function askUserConfig() {
    console.log('\n--- ⚙️ Konfigurasi Bot Interaktif ---');
    console.log('(Tekan Enter langsung jika ingin menggunakan nilai default dari file .env)\n');

    const evUrl = await question(`➡️ Masukkan URL Event\n  [Default: ${config.eventUrl || '-'}] : `);
    if (evUrl.trim()) config.eventUrl = evUrl.trim();

    const tName = await question(`➡️ Masukkan Nama Tiket\n  [Default: ${config.ticketName || '-'}] : `);
    if (tName.trim()) config.ticketName = tName.trim();

    const tQty = await question(`➡️ Jumlah Tiket\n  [Default: ${config.ticketQty || '1'}] : `);
    if (tQty.trim()) config.ticketQty = parseInt(tQty.trim());

    const defaultPaymentStr = config.paymentPriority ? config.paymentPriority.join(', ') : '-';
    const tPay = await question(`➡️ Pilihan Payment Priority (dipisah koma)\n  [Default: ${defaultPaymentStr}] : `);
    if (tPay.trim()) {
        config.paymentPriority = tPay.split(',').map(p => p.trim());
    }

    console.log('\n✅ Konfigurasi dikonfirmasi! Memulai Bot...\n');
    rl.close();
}

async function main() {
    console.log('=== 🚀 Loket Autobuy Bot Starting ===');
    
    // Tanya nilai dinamis config melalui CLI
    await askUserConfig();

    try {
        // Connect ke Chrome instance dari command line user
        const browser = await connectToBrowser(9222);
        
        // Init bot dengan browser yang nyantol
        const bot = new LoketBot(browser);
        
        // Jalankan logic automasi
        await bot.run();

    } catch (error) {
        console.error('\n❌ Bot Error: ', error.message);
        
        // Tips untuk user jika error
        if (error.message.includes('fetch is not defined')) {
            console.error('⚠️ Gunakan Node.js v18 ke atas. Versi node mu terlalu jadul.');
        }
    }
}

main();
