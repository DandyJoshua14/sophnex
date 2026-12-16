import { describe, expect, it } from 'vitest';
import { diffDestinations } from './virtual-terminal-sync';

describe('diffDestinations', () => {
	it('adds desired-but-untracked and removes tracked-but-undesired', () => {
		expect(diffDestinations(['+234801', '+234802'], ['+234802', '+234803'])).toEqual({
			toAdd: ['+234801'],
			toRemove: ['+234803']
		});
	});

	it('is empty when sets match (order-insensitive)', () => {
		expect(diffDestinations(['a', 'b'], ['b', 'a'])).toEqual({ toAdd: [], toRemove: [] });
	});

	it('handles empty desired (unassigned terminal) by removing all', () => {
		expect(diffDestinations([], ['+234801'])).toEqual({ toAdd: [], toRemove: ['+234801'] });
	});
});
