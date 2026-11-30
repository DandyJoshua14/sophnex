import { describe, expect, it, vi } from 'vitest';
import { emailAlreadyRegistered, normalizeSignupEmail } from './signup';
import type { SupabaseClient } from '@supabase/supabase-js';

function mockClient(rpcResult: { data: unknown; error: unknown }): SupabaseClient {
	return { rpc: vi.fn().mockResolvedValue(rpcResult) } as unknown as SupabaseClient;
}

describe('normalizeSignupEmail', () => {
	it('trims and lowercases like Supabase Auth storage', () => {
		expect(normalizeSignupEmail('  Ada@Example.COM  ')).toBe('ada@example.com');
		expect(normalizeSignupEmail(null)).toBe('');
		expect(normalizeSignupEmail(undefined)).toBe('');
	});
});

describe('emailAlreadyRegistered', () => {
	it('returns true when the RPC reports an existing email', async () => {
		const client = mockClient({ data: true, error: null });
		await expect(emailAlreadyRegistered(client, 'ada@example.com')).resolves.toBe(true);
		expect(client.rpc).toHaveBeenCalledWith('auth_email_exists', { p_email: 'ada@example.com' });
	});

	it('returns false for a free email', async () => {
		const client = mockClient({ data: false, error: null });
		await expect(emailAlreadyRegistered(client, 'new@example.com')).resolves.toBe(false);
	});

	it('returns false for a blank email without calling the RPC', async () => {
		const client = mockClient({ data: true, error: null });
		await expect(emailAlreadyRegistered(client, '   ')).resolves.toBe(false);
		expect(client.rpc).not.toHaveBeenCalled();
	});

	it('fails open when the RPC itself errors (migration not applied yet)', async () => {
		const client = mockClient({ data: null, error: { message: 'function does not exist' } });
		await expect(emailAlreadyRegistered(client, 'ada@example.com')).resolves.toBe(false);
	});
});
