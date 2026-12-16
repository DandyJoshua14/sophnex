import { describe, expect, it } from 'vitest';
import {
	LEAD_CATEGORIES,
	isAreaPoint,
	leadDedupeKey,
	mapPlaceToLead,
	planPlacesSearch,
	type GeoPoint
} from './geoapify';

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

describe('planPlacesSearch', () => {
	const texas: GeoPoint = {
		lon: -99.33,
		lat: 31.47,
		label: 'Texas, United States of America',
		placeId: '51abc',
		resultType: 'administrative'
	};

	it('uses the named boundary first when radius is omitted', () => {
		const plans = planPlacesSearch(texas, null);
		expect(plans[0]).toContain('filter=place:51abc');
		expect(plans.at(-1)).toBe('bias=proximity:-99.33,31.47');
	});

	it('hard-circles first when a radius is given, then widens, then proximity', () => {
		const plans = planPlacesSearch(texas, 10);
		expect(plans[0]).toContain('filter=circle:-99.33,31.47,10000');
		expect(plans.some((p) => p.includes('filter=circle:-99.33,31.47,25000'))).toBe(true);
		expect(plans.at(-1)).toBe('bias=proximity:-99.33,31.47');
	});

	it('falls back to the default circle for street-level results', () => {
		const street: GeoPoint = { lon: 3.37, lat: 6.45, label: 'Some Street', resultType: 'street' };
		const plans = planPlacesSearch(street, null);
		expect(plans[0]).toContain('filter=circle:3.37,6.45,10000');
		expect(plans.some((p) => p.includes('filter=place:'))).toBe(false);
	});

	it('classifies area points by result type', () => {
		expect(isAreaPoint(texas)).toBe(true);
		expect(isAreaPoint({ ...texas, resultType: 'street' })).toBe(false);
		expect(isAreaPoint({ lon: 0, lat: 0, label: 'x' })).toBe(false);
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
		expect(lead?.notes).toBe('Acme Bakery, Lagos, Nigeria');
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
