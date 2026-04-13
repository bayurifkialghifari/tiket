const config = require('./config');

class LoketBot {
    constructor(browser) {
        this.browser = browser;
    }

    async sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // Mendeteksi frame tiket, baik jika diembed via Iframe maupun popup new tab baru.
    async getTargetFrame(page) {
        // Cek apakah ada tab baru yang terbuka ke domain widget loket
        const pages = await this.browser.pages();
        for (const p of pages) {
            if (p.url().includes('widget.loket.com')) {
                // Bawa ke depan jika berupa tab baru
                if (p.url() !== page.url()) await p.bringToFront();
                return p;
            }
        }

        // Cek iframe di page utama
        for (const frame of page.frames()) {
            if (frame.url().includes('widget.loket.com')) {
                return frame;
            }
        }

        return page.mainFrame();
    }

    async run() {
        const page = await this.browser.newPage();
        
        console.log(`🌍 Membuka halaman event: ${config.eventUrl}`);
        await page.goto(config.eventUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });

        let frame = page;
        let isOnTicketPage = false;
        
        while (!isOnTicketPage) {
            // Update reference frame (cari widget.loket.com)
            frame = await this.getTargetFrame(page);
            
            try {
                // Cek cepat apakah sudah masuh di page yang ada daftar tiketnya
                await frame.waitForSelector('.ticket-item', { visible: true, timeout: 3000 });
                isOnTicketPage = true;
                console.log('✅ Daftar tiket sudah muncul di hadapan kita!');
                break;
            } catch (err) {
                // Jika belum, cek apakah kita sedang di widget queue antrean?
                if (frame.url().includes('widget.loket.com')) {
                    console.log('⏳ Sedang berada di dalam antrean / loading widget. Menunggu tanpa refresh...');
                    // Tunggu lama, karena ini antrean
                    try {
                        await frame.waitForSelector('.ticket-item', { visible: true, timeout: 60000 }); // 1 minute per cycle
                        isOnTicketPage = true;
                        console.log('✅ Daftar tiket berhasil masuk setelah antrean!');
                        break;
                    } catch (e) {
                         // wait again in next loop
                         continue;
                    }
                }
            }

            // Kalau bukan di widget, berarti kita harus mencari tombol Beli Tiket
            if (!isOnTicketPage) {
                console.log('🔍 Mencari tombol "Beli Tiket"...');
                let clicked = false;

                try {
                    const buyButton = await page.waitForSelector('xpath///button[contains(., "Beli Tiket")]', { visible: true, timeout: 2000 });
                    await buyButton.click();
                    console.log('✅ Tombol "Beli Tiket" diklik!');
                    clicked = true;
                } catch (err) {
                    try {
                        const buyButtonEn = await page.waitForSelector('xpath///button[contains(., "Buy Ticket")]', { visible: true, timeout: 2000 });
                        await buyButtonEn.click();
                        console.log('✅ Tombol "Buy Ticket" diklik!');
                        clicked = true;
                    } catch (e) {
                        // Nggak nemu
                    }
                }

                if (clicked) {
                    console.log('⏳ Menunggu rendering widget Loket atau tab baru...');
                    await this.sleep(4000); // Timeout cukup buat render Iframe / Popup
                } else {
                    console.log('🔄 Tombol beli tiket tidak ditemukan (event belum dibuka / disabled). Auto-refresh 3 detik...');
                    await this.sleep(3000);
                    await page.reload({ waitUntil: 'domcontentloaded' });
                }
            }
        }

        console.log(`🔍 Sedang mencari nama tiket: ${config.ticketName}`);
        const ticketItems = await frame.$$('.ticket-item');
        let ticketFound = false;

        for (const item of ticketItems) {
            const titleEl = await item.$('h6');
            if (titleEl) {
                const titleText = await frame.evaluate(el => el.textContent.trim(), titleEl);
                if (titleText.toLowerCase().includes(config.ticketName.toLowerCase())) {
                    console.log(`✅ MATCH! Tiket: ${titleText}. Mengisi jumlah: ${config.ticketQty}`);
                    ticketFound = true;
                    
                    const selectEl = await item.$('select.ticket-types');
                    if (selectEl) {
                        const selectName = await frame.evaluate(el => el.getAttribute('name'), selectEl);
                        await frame.select(`select[name="${selectName}"]`, config.ticketQty.toString());
                        console.log(`✅ Jumlah tiket diset ke: ${config.ticketQty}`);
                        break;
                    } else {
                        console.log('❌ Pilihan select jumlah tiket tidak tersedia (Status tiket: Sold Out).');
                    }
                }
            }
        }

        if (!ticketFound) {
            console.log('❌ Tiket dengan nama tersebut tidak ditemukan! Mungkin salah ketik di config.');
            return;
        }

        await this.sleep(1000);
        console.log('➡️ Menyelesaikan pemilihan. Klik Order Now...');
        await frame.waitForSelector('#buy_ticket', { visible: true });
        await frame.click('#buy_ticket');

        console.log('⏳ Menunggu form pendaftaran terbuka...');
        await frame.waitForSelector('input[name="firstname"]', { visible: true, timeout: 60000 });
        await this.sleep(1000); 

        console.log('✍️ Mengetik Form Data Diri secara brutal (menghapus cache lama jika ada)...');
        
        const clearAndType = async (selector, text) => {
            const el = await frame.$(selector);
            if (el && text) {
                await el.click({ clickCount: 3 });
                await frame.keyboard.press('Backspace');
                await frame.type(selector, text, {delay: 10});
            }
        };

        await clearAndType('input[name="firstname"]', config.personal.firstName);
        await clearAndType('input[name="lastname"]', config.personal.lastName);
        await clearAndType('input[name="email"]', config.personal.email);
        await clearAndType('input[name="telephone"]', config.personal.phone);
        await clearAndType('input[name="identity_id"]', config.personal.identityId);
        
        if (await frame.$('select[name="dob_day"]')) await frame.select('select[name="dob_day"]', config.personal.dobDay);
        if (await frame.$('select[name="dob_month"]')) await frame.select('select[name="dob_month"]', config.personal.dobMonth);
        if (await frame.$('select[name="dob_year"]')) await frame.select('select[name="dob_year"]', config.personal.dobYear);

        const genderSelector = config.personal.gender === '1' ? '#gender_1' : '#gender_2';
        if (await frame.$(genderSelector)) await frame.click(genderSelector);

        console.log('✔️ Ceklis Agreement & Terms...');
        if (await frame.$('#receive_yes')) await frame.click('#receive_yes');
        if (await frame.$('#accept_toc')) await frame.click('#accept_toc');
        if (await frame.$('#accept_consent')) await frame.click('#accept_consent');

        await this.sleep(500);

        console.log('➡️ Scroll up & Menyelesaikan pengisian data (Klik Next)...');
        await frame.waitForSelector('#form-register, .btn-submit, #btn-register', { visible: true });
        await frame.evaluate(() => {
            const nextBtn = document.querySelector('#form-register') || document.querySelector('.btn-submit') || document.querySelector('#btn-register');
            if (nextBtn) nextBtn.click();
        });

        console.log('⏳ Menunggu Halaman Pembayaran (Payment Method)...');
        try {
            await frame.waitForSelector('#confirmation', { visible: true, timeout: 60000 });
            await frame.waitForSelector('.section-payment-method', { visible: true });
        } catch (e) {
            console.log('⚠️ Warning: Halaman pembayaran lama memuat atau macet. Cek di browser!');
        }

        console.log('💳 Memilih metode pembayaran sesuai prioritas...');
        await this.sleep(2000); 

        const allPayments = await frame.$$('.payment-list');
        let selectedPayment = false;

        for (const priority of config.paymentPriority) {
            if (selectedPayment) break;
            
            for (const paymentDiv of allPayments) {
                const pName = await frame.evaluate(el => {
                    const h6 = el.querySelector('h6');
                    return h6 ? h6.textContent.trim().toLowerCase() : '';
                }, paymentDiv);
                
                if (pName && pName.includes(priority.toLowerCase())) {
                    console.log(`✅ Prioritas cocok! Memilih: ${pName.toUpperCase()}`);
                    
                    // Eksekusi buka panel jika tertutup
                    await frame.evaluate(el => {
                        let body = el.closest('.accordion__body');
                        if(body && body.previousElementSibling && !body.classList.contains('is-active')) {
                            body.previousElementSibling.click();
                        }
                    }, paymentDiv);
                    
                    await this.sleep(800); 
                    await frame.evaluate(el => el.click(), paymentDiv);
                    
                    selectedPayment = true;
                    break;
                }
            }
        }

        if (!selectedPayment) {
            console.log("⚠️ Peringatan: TIDAK ada metode pembayaran otomatis yang cocok! Silakan pilih MANUAL di browser dengan cepat!");
        }

        console.log('➡️ Klik Tombol Final untuk memunculkan Payment Link / QR...');
        await this.sleep(1000);
        try {
            await frame.waitForSelector('#form-register, .btn-submit:not([disabled])', { visible: true, timeout: 5000 });
            await frame.evaluate(() => {
                const btns = document.querySelectorAll('#form-register, .btn-submit');
                for (let b of btns) {
                    if (b.offsetWidth > 0 && b.offsetHeight > 0) {
                        b.click();
                        break;
                    }
                }
            });
            
            console.log('⏳ Menunggu Modal Konfirmasi Pembayaran...');
            await this.sleep(1500); // Tunggu animasi modal muncul
            
            // Cari tombol yang teksnya "OK" dan klik
            await frame.evaluate(() => {
                const buttons = document.querySelectorAll('button');
                for (let btn of buttons) {
                    if (btn.textContent.trim() === 'OK') {
                        btn.click();
                        break;
                    }
                }
            });
            console.log('✅ Modal Konfirmasi disetujui (OK)!');
            console.log('🎉 Lanjut ke halaman pembayaran eksternal (Pay Now/Payment Link)!');
        } catch(e) {
            console.log('⚠️ Gagal menekan Next / OK di payment, silakan tekan secara manual di browser.');
        }

        console.log('🏁 BOT SUDAH SELESAI TUGAS UTAMANYA. Lanjut lunasi pembayaran manual!');
    }
}

module.exports = LoketBot;
