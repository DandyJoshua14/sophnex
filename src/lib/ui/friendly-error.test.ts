import { describe, it, expect } from 'vitest';
import { friendlyError } from './friendly-error';

describe('friendlyError', () => {
	it('maps RLS recursion (42P17) to an actionable admin message', () => {
		const supabaseError = {
			message: 'infinite recursion detected in policy for relation "organisation_members"',
			details: null,
			hint: null,
			code: '42P17'
		};
		const out = friendlyError(supabaseError, 'Fallback message.');
		expect(out).not.toContain('[object Object]');
		expect(out).not.toContain('organisation_members');
		expect(out).not.toContain('42P17');
		expect(out).toBe('Access rules need repair — please contact your administrator.');
	});

	it('extracts messages from plain objects with safe text', () => {
		expect(friendlyError({ message: 'Missing lead.' })).toBe('Missing lead.');
	});

	it('passes through Error instances', () => {
		expect(friendlyError(new Error('Something broke'))).toBe('Something broke');
	});

	it('maps duplicate-key errors to a friendly message', () => {
		expect(
			friendlyError({ message: 'duplicate key value violates unique constraint "x"' })
		).toContain('already exists');
	});

	it('falls back for nullish or empty input', () => {
		expect(friendlyError(null)).toBe('Something went wrong. Please try again.');
		expect(friendlyError(undefined, 'Custom fallback.')).toBe('Custom fallback.');
		expect(friendlyError({})).toBe('Something went wrong. Please try again.');
	});
});
