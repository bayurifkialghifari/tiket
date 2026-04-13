require('dotenv').config();

module.exports = {
    eventUrl: process.env.EVENT_URL,
    ticketName: process.env.TICKET_NAME,
    ticketQty: parseInt(process.env.TICKET_QTY) || 1,
    personal: {
        firstName: process.env.FIRST_NAME || '',
        lastName: process.env.LAST_NAME || '',
        email: process.env.EMAIL || '',
        phoneCode: process.env.PHONE_CODE || '62',
        phone: process.env.PHONE || '',
        identityId: process.env.IDENTITY_ID || '',
        dobDay: process.env.DOB_DAY || '',
        dobMonth: process.env.DOB_MONTH || '',
        dobYear: process.env.DOB_YEAR || '',
        gender: process.env.GENDER === '1' ? '1' : '2' // 1: Male, 2: Female
    },
    paymentPriority: (process.env.PAYMENT_PRIORITY || 'QRIS,Wallet,Virtual Account BCA')
        .split(',')
        .map(p => p.trim())
};
