import * as dotenv from 'dotenv';
dotenv.config();

const secretKey = typeof process !== 'undefined' ? process.env.PAYSTACK_SECRET_KEY ?? '' : '';

export interface PaystackInitializeParams {
	email: string;
	amount: number; // in kobo (Naira × 100)
	reference: string;
	metadata?: Record<string, unknown>;
	callback_url?: string;
}

export interface PaystackInitializeResponse {
	status: boolean;
	message: string;
	data: {
		authorization_url: string;
		access_code: string;
		reference: string;
	};
}

export interface PaystackVerifyResponse {
	status: boolean;
	message: string;
	data: {
		id: number;
		domain: string;
		status: string;
		reference: string;
		amount: number;
		gateway_response: string;
		paid_at: string | null;
		created_at: string;
		channel: string;
		currency: string;
		metadata: Record<string, unknown>;
		customer: { email: string };
		authorization?: Record<string, unknown>;
	};
}

function getSecretKey(): string {
	if (!secretKey) {
		throw new Error('PAYSTACK_SECRET_KEY is not configured');
	}
	return secretKey;
}

const resolvedSecretKey: string | null = getSecretKey();

export async function initializeTransaction(params: PaystackInitializeParams): Promise<PaystackInitializeResponse> {
	const res = await fetch('https://api.paystack.co/transaction/initialize', {
		method: 'POST',
		headers: {
			Authorization: `Bearer ${resolvedSecretKey}`,
			'Content-Type': 'application/json'
		},
		body: JSON.stringify(params)
	});

	const data = await res.json();
	if (!data.status) {
		throw new Error(data.message ?? 'Paystack initialization failed');
	}
	return data as PaystackInitializeResponse;
}

export async function verifyTransaction(reference: string): Promise<PaystackVerifyResponse> {
	const res = await fetch(`https://api.paystack.co/transaction/verify/${reference}`, {
		method: 'GET',
		headers: {
			Authorization: `Bearer ${resolvedSecretKey}`
		}
	});

	const data = await res.json();
	return data as PaystackVerifyResponse;
}

export function generateReference(prefix = 'SPH'): string {
	const ts = Date.now().toString(36);
	const rand = Math.random().toString(36).substring(2, 10);
	return `${prefix}_${ts}_${rand}`.toUpperCase();
}

export function nairaToKobo(amount: number): number {
	return Math.round(amount * 100);
}

export function koboToNaira(kobo: number): number {
	return kobo / 100;
}
