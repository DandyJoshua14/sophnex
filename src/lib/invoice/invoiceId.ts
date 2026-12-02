/**
 * Invoice ID format: INV-DDMMYY-COUNT
 * e.g. INV-240226-01, INV-240226-02
 */

const PREFIX = 'INV';
const DATE_LEN = 6; // DDMMYY
const COUNT_LEN = 2;

function formatDateSegment(d: Date): string {
	const day = String(d.getDate()).padStart(2, '0');
	const month = String(d.getMonth() + 1).padStart(2, '0');
	const year = String(d.getFullYear()).slice(-2);
	return `${day}${month}${year}`;
}

/**
 * Parse an existing invoice ID and return { dateSegment, count } or null if invalid.
 */
export function parseInvoiceId(id: string): { dateSegment: string; count: number } | null {
	const match = id.match(/^INV-(\d{6})-(\d+)$/);
	if (!match) return null;
	return {
		dateSegment: match[1],
		count: parseInt(match[2], 10)
	};
}

/**
 * True when a Supabase/Postgres error is a unique-violation (SQLSTATE 23505),
 * e.g. a same-day invoice ID race from a double submit.
 */
export function isDuplicateKeyError(error: unknown): boolean {
	if (!error || typeof error !== 'object') return false;
	const code = (error as { code?: unknown }).code;
	if (code === '23505') return true;
	const message = (error as { message?: unknown }).message;
	return typeof message === 'string' && /duplicate key|already exists/i.test(message);
}

/**
 * Check if a string is a valid invoice ID format (INV-DDMMYY-COUNT).
 */
export function isValidInvoiceId(id: string): boolean {
	return parseInvoiceId(id) !== null;
}

/**
 * Generate the next invoice ID for a given date based on existing count for that day.
 * countForDay: number of invoices already created on that day (0-indexed or 1-indexed depending on usage).
 * We use 1-based count in the ID, so pass the *current* count of invoices for that day
 * and this returns INV-DDMMYY-(count+1) zero-padded.
 */
export function generateInvoiceId(date: Date, countForDay: number): string {
	const dateSegment = formatDateSegment(date);
	const nextCount = countForDay + 1;
	const countStr = String(nextCount).padStart(COUNT_LEN, '0');
	return `${PREFIX}-${dateSegment}-${countStr}`;
}
