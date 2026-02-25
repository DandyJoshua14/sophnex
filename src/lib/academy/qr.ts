// @ts-expect-error qrcode has no types
import QRCode from 'qrcode';

export async function generateQRDataUrl(
	content: string,
	options?: { size?: number; margin?: number }
): Promise<string> {
	return QRCode.toDataURL(content, {
		width: options?.size ?? 200,
		margin: options?.margin ?? 2,
		color: { dark: '#10112a', light: '#ffffff' }
	});
}

export async function generateQRBuffer(content: string): Promise<Buffer> {
	return QRCode.toBuffer(content, { type: 'png', width: 200, margin: 2 });
}
