// Server-only Paystack helpers: Nigerian bank list, account-name resolution,
// and Virtual Terminal creation. Never import from browser code; the secret
// key stays server-side (PAYSTACK_SECRET_KEY, same key as event tickets).
import { env } from '$env/dynamic/private';

const API_ROOT = 'https://api.paystack.co';

function secretKey(): string {
	const key = (env.PAYSTACK_SECRET_KEY ?? import.meta.env.PAYSTACK_SECRET_KEY ?? '').trim();
	if (!key) throw new Error('PAYSTACK_SECRET_KEY is not configured');
	return key;
}

async function paystackFetch<T>(path: string, init?: RequestInit): Promise<T> {
	const res = await fetch(`${API_ROOT}${path}`, {
		...init,
		signal: init?.signal ?? AbortSignal.timeout(20_000),
		headers: {
			Authorization: `Bearer ${secretKey()}`,
			'Content-Type': 'application/json',
			...(init?.headers ?? {})
		}
	});
	const body = (await res.json().catch(() => ({}))) as {
		status?: boolean;
		message?: string;
		data?: T;
		meta?: { next?: string | null };
	};
	if (!res.ok || body.status === false) {
		throw new Error(
			(typeof body.message === 'string' && body.message) ||
				`Paystack request failed (${res.status})`
		);
	}
	return body.data as T;
}

export interface NigerianBank {
	name: string;
	code: string;
}

let banksCache: { at: number; banks: NigerianBank[] } | null = null;
const BANKS_TTL_MS = 60 * 60 * 1000;

/** All active Nigerian banks (paginated, cached for an hour). */
export async function listNigerianBanks(): Promise<NigerianBank[]> {
	if (banksCache && Date.now() - banksCache.at < BANKS_TTL_MS) return banksCache.banks;
	const banks: NigerianBank[] = [];
	// Paystack can return the same bank code twice (duplicate entries and/or
	// cursor-page overlap) — dedupe by code so keyed UI lists never crash.
	const seenCodes = new Set<string>();
	let next: string | null = null;
	for (let page = 0; page < 5; page++) {
		const qs = new URLSearchParams({ country: 'nigeria', perPage: '100', use_cursor: 'true' });
		if (next) qs.set('next', next);
		const res = await fetch(`${API_ROOT}/bank?${qs.toString()}`, {
			headers: { Authorization: `Bearer ${secretKey()}` },
			signal: AbortSignal.timeout(20_000)
		});
		const body = (await res.json().catch(() => ({}))) as {
			status?: boolean;
			message?: string;
			data?: { name?: string; code?: string; active?: boolean; is_deleted?: boolean }[];
			meta?: { next?: string | null };
		};
		if (!res.ok || body.status === false) {
			throw new Error(body.message || `Could not load Nigerian banks (${res.status})`);
		}
		for (const b of body.data ?? []) {
			if (b.active === false || b.is_deleted === true) continue;
			if (typeof b.name === 'string' && typeof b.code === 'string') {
				if (seenCodes.has(b.code)) continue;
				seenCodes.add(b.code);
				banks.push({ name: b.name, code: b.code });
			}
		}
		next = body.meta?.next ?? null;
		if (!next) break;
	}
	banks.sort((a, b) => a.name.localeCompare(b.name));
	banksCache = { at: Date.now(), banks };
	return banks;
}

export interface ResolvedAccount {
	accountNumber: string;
	accountName: string;
	bankId: number | null;
}

/** Resolve the holder name for a Nigerian account (GET /bank/resolve). */
export async function resolveAccountNumber(
	bankCode: string,
	accountNumber: string
): Promise<ResolvedAccount> {
	const data = await paystackFetch<{
		account_number?: string;
		account_name?: string;
		bank_id?: number;
	}>(
		`/bank/resolve?account_number=${encodeURIComponent(accountNumber)}&bank_code=${encodeURIComponent(bankCode)}`
	);
	const name = (data.account_name ?? '').trim();
	if (!name) throw new Error('Could not resolve an account name for that number.');
	return {
		accountNumber: data.account_number ?? accountNumber,
		accountName: name,
		bankId: typeof data.bank_id === 'number' ? data.bank_id : null
	};
}

/**
 * Normalize a Nigerian WhatsApp number to +234XXXXXXXXXX for the Virtual
 * Terminal API. Returns null when it cannot be a valid NG mobile number.
 */
export function normalizeNigerianWhatsApp(input: string): string | null {
	const cleaned = input.replace(/[\s()-]/g, '');
	let intl: string | null = null;
	if (/^\+234\d{10}$/.test(cleaned)) intl = cleaned;
	else if (/^234\d{10}$/.test(cleaned)) intl = `+${cleaned}`;
	else if (/^0\d{10}$/.test(cleaned)) intl = `+234${cleaned.slice(1)}`;
	if (!intl) return null;
	// NG mobile ranges start 70x/80x/81x/90x/91x after +234.
	return /^\+234[789]\d{9}$/.test(intl) ? intl : null;
}

export interface DedicatedNuban {
	accountNumber: string | null;
	accountName: string | null;
	bank: string | null;
}

/** Extract the dedicated NUBAN from a Virtual Terminal paymentMethods array. */
export function extractDedicatedNuban(paymentMethods: unknown): DedicatedNuban {
	const empty: DedicatedNuban = { accountNumber: null, accountName: null, bank: null };
	if (!Array.isArray(paymentMethods)) return empty;
	const pick =
		paymentMethods.find(
			(m) => m && typeof m === 'object' && (m as { type?: string }).type === 'dedicated_nuban'
		) ?? paymentMethods[0];
	if (!pick || typeof pick !== 'object') return empty;
	const m = pick as Record<string, unknown>;
	const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
	return {
		accountNumber: str(m.account_number),
		accountName: str(m.account_name),
		bank: str(m.bank)
	};
}

export interface CreatedVirtualTerminal {
	code: string;
	dedicatedNuban: DedicatedNuban;
}

/**
 * Create a Paystack Virtual Terminal (POST /virtual_terminal).
 * Returns its code (VT_…) and dedicated NUBAN account details for Nigeria.
 */
export async function createVirtualTerminal(opts: {
	name: string;
	whatsappNumbers?: string[];
}): Promise<CreatedVirtualTerminal> {
	const body: Record<string, unknown> = { name: opts.name };
	// Destinations are synced later from shop staff assignments — creation
	// itself needs none (omitted entirely when empty).
	if (opts.whatsappNumbers && opts.whatsappNumbers.length > 0) {
		body.destinations = opts.whatsappNumbers.map((target) => ({ target }));
	}
	const data = await paystackFetch<{
		code?: string;
		paymentMethods?: unknown;
	}>('/virtual_terminal', {
		method: 'POST',
		body: JSON.stringify(body)
	});
	const code = (data.code ?? '').trim();
	if (!code) throw new Error('Paystack did not return a virtual terminal code.');
	return { code, dedicatedNuban: extractDedicatedNuban(data.paymentMethods) };
}

/** Assign WhatsApp destinations to a virtual terminal (batch). */
export async function assignVirtualTerminalDestinations(
	code: string,
	destinations: { target: string; name?: string | null }[]
): Promise<void> {
	if (destinations.length === 0) return;
	await paystackFetch(`/virtual_terminal/${encodeURIComponent(code)}/destination/assign`, {
		method: 'POST',
		body: JSON.stringify({ destinations })
	});
}

/** Remove WhatsApp destinations from a virtual terminal (batch). */
export async function unassignVirtualTerminalDestinations(
	code: string,
	targets: string[]
): Promise<void> {
	if (targets.length === 0) return;
	await paystackFetch(`/virtual_terminal/${encodeURIComponent(code)}/destination/unassign`, {
		method: 'POST',
		body: JSON.stringify({ targets })
	});
}
