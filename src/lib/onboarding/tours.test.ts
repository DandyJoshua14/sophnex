import { describe, expect, it } from 'vitest';
import { PAGE_TOURS, TOUR_VERSION, tourForPath, tourStateKey } from './tours';

describe('tour registry integrity', () => {
	it('has unique route keys', () => {
		const keys = PAGE_TOURS.map((t) => `${t.match}:${t.route}`);
		expect(new Set(keys).size).toBe(keys.length);
	});

	it('gives every step a target, title and body', () => {
		for (const tour of PAGE_TOURS) {
			expect(tour.steps.length).toBeGreaterThan(0);
			for (const step of tour.steps) {
				expect(step.target.startsWith('[data-tour="')).toBe(true);
				expect(step.title.trim().length).toBeGreaterThan(0);
				expect(step.body.trim().length).toBeGreaterThan(0);
			}
		}
	});

	it('versions state keys so revised tours replay', () => {
		expect(tourStateKey(PAGE_TOURS[0])).toBe(`${PAGE_TOURS[0].route}#${TOUR_VERSION}`);
	});
});

describe('tourForPath', () => {
	it('matches exact routes', () => {
		expect(tourForPath('/dashboard')?.route).toBe('/dashboard');
		expect(tourForPath('/dashboard/profile')?.route).toBe('/dashboard/profile');
	});

	it('matches prefixes for section pages', () => {
		expect(tourForPath('/dashboard/invoices/new')?.route).toBe('/dashboard/invoices');
		expect(tourForPath('/dashboard/brand-kit/abc-123')?.route).toBe('/dashboard/brand-kit');
	});

	it('prefers longer prefixes', () => {
		// /dashboard itself is exact; a nested unknown path falls back to no tour
		// unless a prefix section owns it.
		expect(tourForPath('/dashboard/invoices/xyz/edit')?.route).toBe('/dashboard/invoices');
	});

	it('returns null for untoured pages', () => {
		expect(tourForPath('/login')).toBeNull();
		expect(tourForPath('/sites/some-slug')).toBeNull();
	});
});
