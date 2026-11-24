import { Resend } from 'resend';
import * as dotenv from 'dotenv';
import { generateCheckInQRBuffer } from './qr';
dotenv.config();
const resendApiKey = typeof process !== 'undefined' ? process.env.RESEND_API_KEY : '';
const FROM_EMAIL = 'events@mail.sophnexsolutions.com';
const APP_NAME = 'BizOne';
const BASE_URL = typeof process !== 'undefined' ? String(process.env.VITE_BASE_URL || 'https://sophnexone.com') : 'https://sophnexone.com';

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
	eventEndTime?: string | null;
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

function formatDateShort(dateStr: string): string {
	const d = new Date(dateStr + 'T00:00:00');
	return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

function formatTime(timeStr: string): string {
	const [h, m] = timeStr.split(':').map(Number);
	const period = h >= 12 ? 'PM' : 'AM';
	const hour12 = h % 12 || 12;
	return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

function getAppleCalendarDownloadUrl(eventId: string): string {
	return `${BASE_URL}/api/events/${eventId}/calendar`;
}

export async function sendRegistrationConfirmation(params: RegistrationEmailParams) {
	const client = getClient();
	if (!client) {
		console.warn('Resend API key not configured — skipping email');
		return { sent: false };
	}

	const {
		attendeeName, attendeeEmail, eventTitle, eventDate, eventTime, eventEndTime,
		venueName, venueAddress, ticketTypeName, ticketPrice, checkInCode, themeColour, eventId
	} = params;

	const venue = [venueName, venueAddress].filter(Boolean).join(', ');
	const icsUrl = getAppleCalendarDownloadUrl(eventId);

	// Generate QR code as buffer for inline attachment
	let qrBuffer: Buffer | null = null;
	try {
		qrBuffer = await generateCheckInQRBuffer(checkInCode, eventId, { size: 256 });
	} catch (e) {
		console.error('Failed to generate QR code for email:', e);
	}

	const qrHtml = qrBuffer
		? `<div style="text-align:center;margin:24px 0;">
			<div style="display:inline-block;background:#f0f2f5;border-radius:16px;padding:16px;">
				<img src="cid:qrcode" alt="Check-in QR Code" width="180" height="180" style="display:block;border-radius:8px;" />
			</div>
			<p style="margin:10px 0 0;color:#999;font-size:12px;">Scan at the entrance for quick check-in</p>
		</div>`
		: '';

	const venueBlock = venue
		? `<tr>
			<td style="padding:6px 0;">
				<table cellpadding="0" cellspacing="0" border="0" width="100%">
					<tr>
						<td width="36" valign="top" style="padding-top:2px;">
							<div style="width:32px;height:32px;border-radius:8px;background:${themeColour}12;text-align:center;line-height:32px;">
								<span style="font-size:15px;">📍</span>
							</div>
						</td>
						<td style="padding-left:10px;">
							<p style="margin:0;color:#333;font-size:14px;font-weight:600;">${venueName || ''}</p>
							${venueAddress ? `<p style="margin:2px 0 0;color:#888;font-size:13px;">${venueAddress}</p>` : ''}
						</td>
					</tr>
				</table>
			</td>
		</tr>`
		: '';

	const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/></head>
<body style="margin:0;padding:0;background:#f0f2f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased;">
  <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#f0f2f5;">
    <tr><td align="center" style="padding:32px 16px;">
      <table cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.06);">

        <!-- Header -->
        <tr>
          <td style="background:linear-gradient(135deg,${themeColour} 0%,${themeColour}cc 100%);padding:36px 32px;text-align:center;">
            <div style="width:48px;height:48px;border-radius:12px;background:rgba(255,255,255,0.2);display:inline-block;line-height:48px;margin-bottom:12px;">
              <span style="font-size:22px;">✓</span>
            </div>
            <h1 style="margin:0;color:#ffffff;font-size:24px;font-weight:700;letter-spacing:-0.5px;">Registration Confirmed</h1>
            <p style="margin:8px 0 0;color:rgba(255,255,255,0.8);font-size:14px;">You're all set!</p>
          </td>
        </tr>

        <!-- Body -->
        <tr>
          <td style="padding:32px;">
            <p style="margin:0 0 4px;color:#333;font-size:16px;">Hi <strong>${attendeeName}</strong>,</p>
            <p style="margin:0 0 28px;color:#666;font-size:14px;line-height:1.6;">Your registration has been confirmed. Here are your event details.</p>

            <!-- Event Card -->
            <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#f8f9fb;border-radius:12px;margin-bottom:24px;">
              <tr>
                <td style="padding:20px;">
                  <table cellpadding="0" cellspacing="0" border="0" width="100%">
                    <!-- Event Title -->
                    <tr>
                      <td style="padding-bottom:14px;">
                        <h2 style="margin:0;color:#1a1a2e;font-size:18px;font-weight:700;">${eventTitle}</h2>
                      </td>
                    </tr>
                    <!-- Date -->
                    <tr>
                      <td style="padding:6px 0;">
                        <table cellpadding="0" cellspacing="0" border="0" width="100%">
                          <tr>
                            <td width="36" valign="top" style="padding-top:2px;">
                              <div style="width:32px;height:32px;border-radius:8px;background:${themeColour}12;text-align:center;line-height:32px;">
                                <span style="font-size:15px;">📅</span>
                              </div>
                            </td>
                            <td style="padding-left:10px;">
                              <p style="margin:0;color:#333;font-size:14px;font-weight:600;">${formatDate(eventDate)}</p>
                              <p style="margin:2px 0 0;color:#888;font-size:13px;">${formatTime(eventTime)}${eventEndTime ? ` — ${formatTime(eventEndTime)}` : ''}</p>
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                    <!-- Venue -->
                    ${venueBlock}
                    <!-- Ticket -->
                    <tr>
                      <td style="padding:6px 0;">
                        <table cellpadding="0" cellspacing="0" border="0" width="100%">
                          <tr>
                            <td width="36" valign="top" style="padding-top:2px;">
                              <div style="width:32px;height:32px;border-radius:8px;background:${themeColour}12;text-align:center;line-height:32px;">
                                <span style="font-size:15px;">🎫</span>
                              </div>
                            </td>
                            <td style="padding-left:10px;">
                              <p style="margin:0;color:#333;font-size:14px;font-weight:600;">${ticketTypeName}</p>
                              <p style="margin:2px 0 0;color:#888;font-size:13px;">${ticketPrice > 0 ? `₦${ticketPrice.toLocaleString()}` : 'Free'}</p>
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>

            <!-- Check-in Code -->
            <table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-bottom:24px;">
              <tr>
                <td style="background:linear-gradient(135deg,${themeColour}08 0%,${themeColour}04 100%);border:1px solid ${themeColour}18;border-radius:12px;padding:24px;text-align:center;">
                  <p style="margin:0 0 8px;color:#999;font-size:11px;text-transform:uppercase;letter-spacing:1.5px;font-weight:600;">Your Check-in Code</p>
                  <p style="margin:0;font-size:32px;font-weight:800;color:${themeColour};letter-spacing:6px;font-family:'SF Mono',SFMono-Regular,Menlo,Monaco,Consolas,monospace;">${checkInCode}</p>
                  <p style="margin:10px 0 0;color:#aaa;font-size:12px;">Show this at the event entrance</p>
                </td>
              </tr>
            </table>

            <!-- QR Code -->
            ${qrHtml}

            <!-- Add to Calendar -->
            <table cellpadding="0" cellspacing="0" border="0" width="100%" style="margin-bottom:24px;">
              <tr>
                <td>
                  <p style="margin:0 0 12px;color:#999;font-size:11px;text-transform:uppercase;letter-spacing:1.5px;font-weight:600;text-align:center;">Add to Calendar</p>
                  <a href="${icsUrl}" style="display:block;text-decoration:none;">
                    <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background:linear-gradient(135deg,${themeColour} 0%,${themeColour}cc 100%);border-radius:12px;">
                      <tr>
                        <td style="padding:14px 20px;text-align:center;">
                          <span style="color:#ffffff;font-size:14px;font-weight:600;">📅&nbsp; Add to Your Calendar</span>
                        </td>
                      </tr>
                    </table>
                  </a>
                  <p style="margin:8px 0 0;color:#bbb;font-size:11px;text-align:center;">Downloads an .ics file — works with Google, Apple, Outlook &amp; any calendar app</p>
                </td>
              </tr>
            </table>

            <!-- Footer -->
            <table cellpadding="0" cellspacing="0" border="0" width="100%">
              <tr>
                <td style="border-top:1px solid #eee;padding-top:20px;text-align:center;">
                  <p style="margin:0;color:#ccc;font-size:11px;">&copy; ${new Date().getFullYear()} ${APP_NAME} &middot; BizOne</p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

	try {
		const emailParams: any = {
			from: `${APP_NAME} <${FROM_EMAIL}>`,
			to: [attendeeEmail],
			subject: `Registration Confirmed — ${eventTitle}`,
			html
		};
		if (qrBuffer) {
			emailParams.attachments = [{
				filename: 'qrcode.png',
				content: qrBuffer,
				cid: 'qrcode'
			}];
		}
		const { data, error } = await client.emails.send(emailParams);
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

export async function sendEventReminder(params: Omit<RegistrationEmailParams, 'checkInCode' | 'qrCodeDataUrl'>) {
	const client = getClient();
	if (!client) return { sent: false };

	const { attendeeName, attendeeEmail, eventTitle, eventDate, eventTime, venueName, venueAddress, ticketTypeName, themeColour, eventId } = params;

	const venue = [venueName, venueAddress].filter(Boolean).join(', ');

	const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"/></head>
<body style="margin:0;padding:0;background:#f0f2f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#f0f2f5;">
    <tr><td align="center" style="padding:32px 16px;">
      <table cellpadding="0" cellspacing="0" border="0" width="100%" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.06);">
        <tr>
          <td style="background:linear-gradient(135deg,${themeColour} 0%,${themeColour}cc 100%);padding:32px;text-align:center;">
            <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:700;">Event Reminder</h1>
          </td>
        </tr>
        <tr>
          <td style="padding:32px;">
            <p style="margin:0 0 4px;color:#333;font-size:16px;">Hi <strong>${attendeeName}</strong>,</p>
            <p style="margin:0 0 24px;color:#666;font-size:14px;">This is a friendly reminder about your upcoming event.</p>
            <table cellpadding="0" cellspacing="0" border="0" width="100%" style="background:#f8f9fb;border-radius:12px;padding:20px;">
              <tr><td>
                <h3 style="margin:0 0 8px;color:#1a1a2e;font-size:18px;">${eventTitle}</h3>
                <p style="margin:4px 0;color:#555;font-size:14px;">${formatDate(eventDate)} at ${formatTime(eventTime)}</p>
                ${venue ? `<p style="margin:4px 0;color:#555;font-size:14px;">${venue}</p>` : ''}
              </td></tr>
            </table>
            <p style="margin:20px 0 0;color:#888;font-size:13px;text-align:center;">We look forward to seeing you there!</p>
            <hr style="border:none;border-top:1px solid #eee;margin:24px 0;"/>
            <p style="margin:0;color:#ccc;font-size:11px;text-align:center;">&copy; ${new Date().getFullYear()} ${APP_NAME}</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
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
