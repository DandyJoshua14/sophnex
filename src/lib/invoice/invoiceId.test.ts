import { describe, expect, it } from 'vitest';
import {
	generateInvoiceId,
	isDuplicateKeyError,
	isValidInvoiceId,
	parseInvoiceId
} from './invoiceId';

describe('generateInvoiceId', () => {
	it('formats INV-DDMMYY-NN with a 1-based count', () => {
		expect(generateInvoiceId(new Date(2026, 10, 30), 0)).toBe('INV-301126-01');
		expect(generateInvoiceId(new Date(2026, 10, 30), 9)).toBe('INV-301126-10');
	});

	it('round-trips through parse/isValid', () => {
		const id = generateInvoiceId(new Date(2026, 10, 30), 2);
		expect(isValidInvoiceId(id)).toBe(true);
		expect(parseInvoiceId(id)).toEqual({ dateSegment: '301126', count: 3 });
		expect(isValidInvoiceId('INV-123')).toBe(false);
	});
});

describe('isDuplicateKeyError', () => {
	it('detects Postgres unique violations by code', () => {
		expect(isDuplicateKeyError({ code: '23505', message: 'x' })).toBe(true);
	});

	it('detects duplicates by message text', () => {
		expect(
			isDuplicateKeyError({
				message: 'duplicate key value violates unique constraint "invoices_pkey"'
			})
		).toBe(true);
		expect(isDuplicateKeyError(new Error('already exists'))).toBe(true);
	});

	it('rejects other errors', () => {
		expect(isDuplicateKeyError({ code: '42501', message: 'permission denied' })).toBe(false);
		expect(isDuplicateKeyError(null)).toBe(false);
		expect(isDuplicateKeyError('boom')).toBe(false);
	});
});
