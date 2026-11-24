import type { RequestHandler } from './$types';
import { generateCheckInQR } from '$lib/events/qr';

export const GET: RequestHandler = async ({ params }) => {
	const qrDataUrl = await generateCheckInQR(params.code, params.id, { size: 256 });

	// Extract base64 data from data URL
	const base64 = qrDataUrl.split(',')[1];
	const buffer = Buffer.from(base64, 'base64');

	return new Response(buffer, {
		status: 200,
		headers: {
			'Content-Type': 'image/png',
			'Cache-Control': 'public, max-age=31536000, immutable'
		}
	});
};
