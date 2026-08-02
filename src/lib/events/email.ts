import { Resend } from 'resend';
import * as dotenv from 'dotenv';
dotenv.config();
const resendApiKey = typeof process !== 'undefined' ? process.env.RESEND_API_KEY : '';
const FROM_EMAIL = 'events@mail.sophnexsolutions.com';
const APP_NAME = 'Sophnex One';

let resendClient: Resend | null = null;

function getClient() {
	if (!resendClient && resendApiKey) {
		resendClient = new Resend(resendApiKey);
	}
	return resendClient;
}

interface RegistrationEmailParams {
	attendeeName: string;
	attendeeEmail: string;
	eventTitle: string;
	eventDate: string;
	eventTime: string;
	venueName: string | null;
	venueAddress: string | null;
	ticketTypeName: string;
	ticketPrice: number;
	checkInCode: string;
	themeColour: string;
	eventId: string;
}

function formatDate(dateStr: string): string {
	const d = new Date(dateStr + 'T00:00:00');
	return d.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
}

function formatTime(timeStr: string): string {
	const [h, m] = timeStr.split(':').map(Number);
	const period = h >= 12 ? 'PM' : 'AM';
	const hour12 = h % 12 || 12;
	return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

export async function sendRegistrationConfirmation(params: RegistrationEmailParams) {
	const client = getClient();
	if (!client) {
		console.warn('Resend API key not configured — skipping email');
		return { sent: false };
	}

	const { attendeeName, attendeeEmail, eventTitle, eventDate, eventTime, venueName, venueAddress, ticketTypeName, ticketPrice, checkInCode, themeColour, eventId } = params;

	const venueHtml = venueName
		? `<p style="margin:4px 0;color:#555;font-size:15px;">${venueName}${venueAddress ? `<br/><span style="color:#888;">${venueAddress}</span>` : ''}</p>`
		: '';

	const priceHtml = ticketPrice > 0
		? `<p style="margin:4px 0;color:#555;font-size:15px;">Ticket: <strong>${ticketTypeName}</strong> — ₦${ticketPrice.toLocaleString()}</p>`
		: `<p style="margin:4px 0;color:#555;font-size:15px;">Ticket: <strong>${ticketTypeName}</strong> (Free)</p>`;

	const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"/></head>
<body style="margin:0;padding:0;background:#f4f6f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <div style="max-width:560px;margin:30px auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,0.08);">
    <div style="background:${themeColour};padding:28px 32px;text-align:center;">
      <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:700;">${APP_NAME}</h1>
    </div>
    <div style="padding:32px;">
      <h2 style="margin:0 0 8px;color:#1a1a2e;font-size:20px;">Registration Confirmed</h2>
      <p style="margin:0 0 24px;color:#666;font-size:15px;">Hi ${attendeeName}, your registration for the event below is confirmed.</p>
      <div style="background:#f8f9fb;border-radius:8px;padding:20px;margin-bottom:24px;">
        <h3 style="margin:0 0 8px;color:#1a1a2e;font-size:18px;">${eventTitle}</h3>
        <p style="margin:4px 0;color:#555;font-size:15px;">${formatDate(eventDate)} at ${formatTime(eventTime)}</p>
        ${venueHtml}
        ${priceHtml}
      </div>
      <div style="text-align:center;margin-bottom:24px;">
        <p style="margin:0 0 8px;color:#888;font-size:13px;text-transform:uppercase;letter-spacing:1px;">Your Check-in Code</p>
        <p style="margin:0;font-size:28px;font-weight:700;color:${themeColour};letter-spacing:4px;font-family:monospace;">${checkInCode}</p>
      </div>
      <p style="margin:0 0 8px;color:#888;font-size:13px;text-align:center;">Show this code at the event entrance for check-in.</p>
      <hr style="border:none;border-top:1px solid #eee;margin:24px 0;"/>
      <p style="margin:0;color:#aaa;font-size:12px;text-align:center;">&copy; ${new Date().getFullYear()} ${APP_NAME} &middot; Sophnex Solutions Limited</p>
    </div>
  </div>
</body>
</html>`;

	try {
		const { data, error } = await client.emails.send({
			from: `${APP_NAME} <${FROM_EMAIL}>`,
			to: [attendeeEmail],
			subject: `Registration Confirmed — ${eventTitle}`,
			html
		});
		if (error) {
			console.error('Resend error:', error);
			return { sent: false, error };
		}
		return { sent: true, id: data?.id };
	} catch (err) {
		console.error('Failed to send confirmation email:', err);
		return { sent: false, error: err };
	}
}

export async function sendEventReminder(params: Omit<RegistrationEmailParams, 'checkInCode'>) {
	const client = getClient();
	if (!client) return { sent: false };

	const { attendeeName, attendeeEmail, eventTitle, eventDate, eventTime, venueName, venueAddress, ticketTypeName, themeColour } = params;

	const venueHtml = venueName
		? `<p style="margin:4px 0;color:#555;font-size:15px;">${venueName}${venueAddress ? `<br/><span style="color:#888;">${venueAddress}</span>` : ''}</p>`
		: '';

	const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"/></head>
<body style="margin:0;padding:0;background:#f4f6f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <div style="max-width:560px;margin:30px auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,0.08);">
    <div style="background:${themeColour};padding:28px 32px;text-align:center;">
      <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:700;">${APP_NAME}</h1>
    </div>
    <div style="padding:32px;">
      <h2 style="margin:0 0 8px;color:#1a1a2e;font-size:20px;">Event Reminder</h2>
      <p style="margin:0 0 24px;color:#666;font-size:15px;">Hi ${attendeeName}, this is a friendly reminder about your upcoming event.</p>
      <div style="background:#f8f9fb;border-radius:8px;padding:20px;margin-bottom:24px;">
        <h3 style="margin:0 0 8px;color:#1a1a2e;font-size:18px;">${eventTitle}</h3>
        <p style="margin:4px 0;color:#555;font-size:15px;">${formatDate(eventDate)} at ${formatTime(eventTime)}</p>
        ${venueHtml}
        <p style="margin:4px 0;color:#555;font-size:15px;">Ticket: <strong>${ticketTypeName}</strong></p>
      </div>
      <p style="margin:0;color:#888;font-size:13px;text-align:center;">We look forward to seeing you there!</p>
      <hr style="border:none;border-top:1px solid #eee;margin:24px 0;"/>
      <p style="margin:0;color:#aaa;font-size:12px;text-align:center;">&copy; ${new Date().getFullYear()} ${APP_NAME} &middot; Sophnex Solutions Limited</p>
    </div>
  </div>
</body>
</html>`;

	try {
		const { error } = await client.emails.send({
			from: `${APP_NAME} <${FROM_EMAIL}>`,
			to: [attendeeEmail],
			subject: `Reminder: ${eventTitle} — ${formatDate(eventDate)}`,
			html
		});
		if (error) return { sent: false, error };
		return { sent: true };
	} catch (err) {
		return { sent: false, error: err };
	}
}
