import { describe, expect, it } from 'vitest';
import { LEAD_CATEGORIES, leadDedupeKey, mapPlaceToLead } from './geoapify';

describe('LEAD_CATEGORIES', () => {
	it('has a default bucket plus specific types', () => {
		expect(LEAD_CATEGORIES.all).toContain('commercial');
		expect(Object.keys(LEAD_CATEGORIES).length).toBeGreaterThan(5);
	});

	it('maps UI values to Geoapify category codes, never display labels', () => {
		expect(LEAD_CATEGORIES['catering.restaurant']).toBe('catering.restaurant');
		for (const codes of Object.values(LEAD_CATEGORIES)) {
			for (const code of codes.split(',')) {
				expect(code).toMatch(/^[a-z_]+(\.[a-z_]+)*$/);
			}
		}
	});
});

describe('mapPlaceToLead', () => {
	const place = {
		place_id: 'abc123',
		name: 'Acme Bakery',
		city: 'Lagos',
		country: 'Nigeria',
		formatted: 'Acme Bakery, Lagos, Nigeria',
		categories: ['catering.bakery']
	};

	it('maps names, contacts and provenance', () => {
		const lead = mapPlaceToLead(
			place,
			{ website: 'https://acme.example', phone: '+2348012345678' },
			'org-1'
		);
		expect(lead).toMatchObject({
			business_name: 'Acme Bakery',
			city: 'Lagos',
			country: 'Nigeria',
			phone_number: '+2348012345678',
			website_url: 'https://acme.example',
			created_by: 'org-1'
		});
		expect(lead?.notes).toContain('abc123');
	});

	it('rejects unnamed or generic places', () => {
		expect(mapPlaceToLead({ ...place, name: undefined }, null, 'org-1')).toBeNull();
		expect(mapPlaceToLead({ ...place, name: 'Building' }, null, 'org-1')).toBeNull();
		expect(mapPlaceToLead({ ...place, name: '[Business Name]' }, null, 'org-1')).toBeNull();
	});
});

describe('leadDedupeKey', () => {
	it('prefers website host', () => {
		expect(
			leadDedupeKey({
				website_url: 'https://www.acme.example/menu',
				business_name: 'Acme',
				city: 'Lagos'
			})
		).toBe('web:acme.example');
	});

	it('falls back to name + city', () => {
		expect(leadDedupeKey({ business_name: 'Acme Bakery', city: 'Lagos' })).toBe(
			'name:acme bakery|lagos'
		);
		expect(leadDedupeKey({ business_name: '', city: 'Lagos' })).toBeNull();
		expect(leadDedupeKey({ business_name: 'Acme', website_url: 'not a url' })).toBe('name:acme|');
	});
});
