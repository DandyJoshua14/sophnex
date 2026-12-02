import { describe, expect, it } from 'vitest';
import { estimateTokens, getDailyCap, nextResetUTC, usageDayUTC } from './quota';

describe('usageDayUTC', () => {
	it('buckets by UTC day', () => {
		expect(usageDayUTC(new Date('2026-12-02T23:59:59Z'))).toBe('2026-12-02');
		expect(usageDayUTC(new Date('2026-12-03T00:00:01Z'))).toBe('2026-12-03');
	});
});

describe('nextResetUTC', () => {
	it('is the next UTC midnight', () => {
		expect(nextResetUTC('2026-12-02')).toBe('2026-12-03T00:00:00.000Z');
	});
});

describe('estimateTokens', () => {
	it('counts reasoning and scales by chars', () => {
		expect(estimateTokens(4000, 4000, 2000)).toEqual({ promptTokens: 500, completionTokens: 2000 });
	});

	it('never goes negative', () => {
		expect(estimateTokens(0, 0, 0)).toEqual({ promptTokens: 0, completionTokens: 0 });
	});
});

describe('getDailyCap', () => {
	it('defaults to the free pool size', () => {
		expect(getDailyCap()).toBe(200000);
	});
});
