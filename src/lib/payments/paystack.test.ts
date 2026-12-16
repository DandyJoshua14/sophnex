import { describe, expect, it } from 'vitest';
import { extractDedicatedNuban, normalizeNigerianWhatsApp } from './paystack';

describe('normalizeNigerianWhatsApp', () => {
	it('normalizes local formats to +234…', () => {
		expect(normalizeNigerianWhatsApp('0803 123 4567')).toBe('+2348031234567');
		expect(normalizeNigerianWhatsApp('2348031234567')).toBe('+2348031234567');
		expect(normalizeNigerianWhatsApp('+234-803-123-4567')).toBe('+2348031234567');
	});

	it('rejects non-Nigerian or malformed numbers', () => {
		expect(normalizeNigerianWhatsApp('+12025550123')).toBeNull();
		expect(normalizeNigerianWhatsApp('12345')).toBeNull();
		expect(normalizeNigerianWhatsApp('')).toBeNull();
	});
});

describe('extractDedicatedNuban', () => {
	it('prefers the dedicated_nuban entry', () => {
		expect(
			extractDedicatedNuban([
				{ type: 'other', account_number: '111' },
				{
					type: 'dedicated_nuban',
					account_number: '9964842038',
					account_name: 'Paystack Demo/Sales Point #1',
					bank: 'Paystack-Titan'
				}
			])
		).toEqual({
			accountNumber: '9964842038',
			accountName: 'Paystack Demo/Sales Point #1',
			bank: 'Paystack-Titan'
		});
	});

	it('handles missing or malformed payloads', () => {
		const empty = { accountNumber: null, accountName: null, bank: null };
		expect(extractDedicatedNuban(undefined)).toEqual(empty);
		expect(extractDedicatedNuban([])).toEqual(empty);
		expect(extractDedicatedNuban('nope')).toEqual(empty);
	});
});
