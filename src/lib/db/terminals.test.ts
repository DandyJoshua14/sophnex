import { describe, expect, it } from 'vitest';
import { scopeBranchIds } from './terminals';

describe('scopeBranchIds', () => {
	it('returns null (no restriction) for owners and admins', () => {
		expect(scopeBranchIds('owner', [])).toBeNull();
		expect(scopeBranchIds('admin', ['b1'])).toBeNull();
	});

	it('returns the distinct staff branches for everyone else', () => {
		expect(scopeBranchIds('member', ['b1', 'b2', 'b1', null])).toEqual(['b1', 'b2']);
		expect(scopeBranchIds('viewer', [])).toEqual([]);
		expect(scopeBranchIds(null, ['b1'])).toEqual(['b1']);
	});
});
