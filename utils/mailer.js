const nodemailer = require('nodemailer');

// Create a function to get a fresh transporter. Supports explicit SMTP config via
// SMTP_HOST/SMTP_PORT/SMTP_SECURE or legacy SMTP_USER/SMTP_PASSWORD. Falls back to
// an Ethereal test account when no credentials are provided (developer-friendly).
const getTransporter = async () => {
	// Prefer explicit host/port configuration
	if (process.env.SMTP_HOST) {
		const host = process.env.SMTP_HOST;
		const port = process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : 587;
		const secure = process.env.SMTP_SECURE === 'true' || port === 465;

		return nodemailer.createTransport({
			host,
			port,
			secure,
			auth: process.env.SMTP_USER ? {
				user: process.env.SMTP_USER,
				pass: process.env.SMTP_PASSWORD
			} : undefined,
			connectionTimeout: 10000,
			socketTimeout: 10000,
			family: 4
		});
	}

	// If only SMTP_USER and SMTP_PASSWORD are provided, try Gmail-compatible settings
	if (process.env.SMTP_USER && process.env.SMTP_PASSWORD) {
		return nodemailer.createTransport({
			service: 'gmail',
			auth: {
				user: process.env.SMTP_USER,
				pass: process.env.SMTP_PASSWORD
			},
			connectionTimeout: 10000,
			socketTimeout: 10000,
			family: 4
		});
	}

	// Fallback: create an Ethereal test account for development/testing
	const testAccount = await nodemailer.createTestAccount();
	const transporter = nodemailer.createTransport({
		host: 'smtp.ethereal.email',
		port: 587,
		secure: false,
		auth: {
			user: testAccount.user,
			pass: testAccount.pass
		}
	});

	console.warn('No SMTP credentials found — using Ethereal test account. View messages at:', `https://ethereal.email/messages`);
	return transporter;
};

// Non-blocking email send function
const _sendEmailAsync = async (mailOptions) => {
	let transporter = null;
	try {
		transporter = await getTransporter();

		// Verify transporter before sending
		try {
			await transporter.verify();
		} catch (verifyErr) {
			console.error('SMTP verify failed:', verifyErr && verifyErr.message ? verifyErr.message : verifyErr);
			// still try to send, but log warning
		}

		const emailPromise = transporter.sendMail(mailOptions);
		const timeoutPromise = new Promise((_, reject) => {
			setTimeout(() => reject(new Error('Email timeout')), 15000);
		});

		const info = await Promise.race([emailPromise, timeoutPromise]);
		console.log('Email sent:', info && info.messageId ? info.messageId : info);

		// If using Ethereal, print preview URL
		const preview = nodemailer.getTestMessageUrl ? nodemailer.getTestMessageUrl(info) : null;
		if (preview) console.log('Preview URL:', preview);

		return true;
	} catch (error) {
		console.error('Email error:', error && error.stack ? error.stack : error);
		return false;
	} finally {
		if (transporter && transporter.close) transporter.close();
	}
};

// Convenience wrappers
const sendVerificationOTP = async (userEmail, otp) => {
	const fromAddress = process.env.SMTP_USER || 'no-reply@alchemy.local';
	const mailOptions = {
		from: { name: 'Alchemy Team', address: fromAddress },
		to: userEmail,
		subject: 'Email Verification - Alchemy',
		html: `
			<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
				<h2 style="color: #2c3e50;">Verify Your Email</h2>
				<p>Your verification code is:</p>
				<div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; text-align: center;">
					<h1 style="color: #2c3e50; letter-spacing: 5px;">${otp}</h1>
				</div>
				<p>This code will expire in 10 minutes.</p>
			</div>
		`
	};
	_sendEmailAsync(mailOptions).catch(console.error);
	return true;
};

const sendPasswordEmail = async (userEmail, password) => {
	const fromAddress = process.env.SMTP_USER || 'no-reply@alchemy.local';
	const mailOptions = {
		from: { name: 'Alchemy Team', address: fromAddress },
		to: userEmail,
		subject: 'Your Alchemy Account Password',
		html: `
			<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
				<h2 style="color: #2c3e50; text-align: center;">Your Alchemy Account Password</h2>
				<p style="font-size: 16px; color: #333;">Hello,</p>
				<p style="font-size: 16px; color: #333;">Here is the password you saved for accessing your Alchemy account:</p>
				<p style="font-size: 18px; font-weight: bold; color: #2c3e50; text-align: center;">${password}</p>
				<p style="font-size: 16px; color: #333;">Please keep this information secure and do not share it with anyone.</p>
				<p style="font-size: 16px; color: #333;">Thank you,<br>The Alchemy Team</p>
			</div>
		`
	};
	_sendEmailAsync(mailOptions).catch(console.error);
	return true;
};

const sendRequestNotification = async (userEmail, projectTitle, requestType) => {
	let subject, htmlContent;
	switch (requestType) {
		case 'project_application':
			subject = '🔥 New  Request';
			htmlContent = `You have received a new application for your project: <strong>${projectTitle}</strong>`;
			break;
		case 'application_accepted':
			subject = '🎉 Application Accepted';
			htmlContent = `Your application for <strong>${projectTitle}</strong> has been accepted.`;
			break;
		default:
			subject = 'Application Update';
			htmlContent = `Update regarding your application for <strong>${projectTitle}</strong>.`;
	}

	const fromAddress = process.env.SMTP_USER || 'no-reply@alchemy.local';
	const mailOptions = {
		from: { name: 'Alchemy Team', address: fromAddress },
		to: userEmail,
		subject,
		html: `<div>${htmlContent}</div>`
	};
	_sendEmailAsync(mailOptions).catch(console.error);
	return true;
};

module.exports = {
	sendVerificationOTP,
	sendPasswordEmail,
	sendRequestNotification,
	_sendEmailAsync
};

