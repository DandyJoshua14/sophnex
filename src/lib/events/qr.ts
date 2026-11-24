// @ts-expect-error qrcode has no types
import QRCode from 'qrcode';

export async function generateCheckInQR(
	checkInCode: string,
	eventId: string,
	options?: { size?: number }
): Promise<string> {
	const payload = JSON.stringify({ code: checkInCode, event: eventId });
	return QRCode.toDataURL(payload, {
		width: options?.size ?? 256,
		margin: 2,
		color: { dark: '#1a1a2e', light: '#ffffff' },
		errorCorrectionLevel: 'M'
	});
}

export async function generateCheckInQRBuffer(
	checkInCode: string,
	eventId: string,
	options?: { size?: number }
): Promise<Buffer> {
	const payload = JSON.stringify({ code: checkInCode, event: eventId });
	return QRCode.toBuffer(payload, {
		type: 'png',
		width: options?.size ?? 256,
		margin: 2,
		color: { dark: '#1a1a2e', light: '#ffffff' },
		errorCorrectionLevel: 'M'
	});
}
