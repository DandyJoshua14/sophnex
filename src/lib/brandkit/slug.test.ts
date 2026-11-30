import { describe, expect, it } from 'vitest';
import { isValidSlug, slugify, suggestFreeSlug, suffixedSlug } from './slug';

describe('slugify', () => {
	it('lowercases and hyphenates like the server rules', () => {
		expect(slugify('Acme Bakery!')).toBe('acme-bakery');
		expect(slugify('  --Hello__World--  ')).toBe('hello-world');
	});

	it('caps length at 60 chars', () => {
		expect(slugify('a'.repeat(100)).length).toBeLessThanOrEqual(60);
	});

	it('falls back for empty input', () => {
		expect(slugify('!!!').startsWith('site-')).toBe(true);
	});
});

describe('isValidSlug', () => {
	it('accepts the publish form pattern', () => {
		expect(isValidSlug('acme-bakery')).toBe(true);
		expect(isValidSlug('Acme')).toBe(false);
		expect(isValidSlug('acme_bakery')).toBe(false);
		expect(isValidSlug('-acme-')).toBe(false);
		expect(isValidSlug('')).toBe(false);
	});
});

describe('suggestFreeSlug', () => {
	it('returns the base when free', async () => {
		await expect(suggestFreeSlug('acme', async () => false)).resolves.toEqual({
			available: true,
			suggestion: 'acme'
		});
	});

	it('walks numbered variants when taken', async () => {
		const takenSet = new Set(['acme', 'acme-2', 'acme-3']);
		const res = await suggestFreeSlug('Acme!', async (s) => takenSet.has(s));
		expect(res).toEqual({ available: false, suggestion: 'acme-4' });
	});
});

describe('suffixedSlug', () => {
	it('stays within length and stays valid', () => {
		const s = suffixedSlug('acme-bakery');
		expect(s.startsWith('acme-bakery-')).toBe(true);
		expect(isValidSlug(s)).toBe(true);
	});
});
