const mailer = require('../utils/mailer');

(async () => {
    const to = process.env.TEST_EMAIL || process.env.SMTP_USER;
    if (!to) {
        console.error('No TEST_EMAIL or SMTP_USER set in environment. Set TEST_EMAIL or SMTP_USER in .env');
        process.exit(1);
    }

    const mailOptions = {
        from: {
            name: 'Alchemy Test',
            address: process.env.SMTP_USER || 'no-reply@alchemy.local'
        },
        to,
        subject: 'Alchemy - SMTP Test Message',
        text: 'This is a test message sent to verify SMTP configuration.'
    };

    try {
        const ok = await mailer._sendEmailAsync(mailOptions);
        console.log('Send result:', ok);
        process.exit(ok ? 0 : 2);
    } catch (err) {
        console.error('Test send failed:', err);
        process.exit(1);
    }
})();
