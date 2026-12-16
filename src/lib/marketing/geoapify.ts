// Server-only Geoapify lead discovery (no-extension alternative).
// Flow: geocode a location string -> Places search in a circle ->
// per-place details (website/phone) -> mapped lead rows.
// Never import this module (or the API key) from browser code.
import { env } from '$env/dynamic/private';

const GEOCODE_URL = 'https://api.geoapify.com/v1/geocode/search';
const PLACES_URL = 'https://api.geoapify.com/v2/places';
const DETAILS_URL = 'https://api.geoapify.com/v2/place-details';

/**
 * UI category value -> Geoapify `categories` parameter (comma-separated codes).
 * Keys must match the UI select values in LeadsTab.svelte GEN_CATEGORIES.
 * Values are Geoapify category codes — never display labels.
 */
export const LEAD_CATEGORIES: Record<string, string> = {
	all: 'commercial,catering,accommodation',
	'catering.restaurant': 'catering.restaurant',
	'catering.cafe': 'catering.cafe',
	'catering.fast_food': 'catering.fast_food',
	'catering.bar': 'catering.bar',
	'accommodation.hotel': 'accommodation.hotel',
	'commercial.supermarket': 'commercial.supermarket',
	'healthcare.pharmacy': 'healthcare.pharmacy',
	'healthcare.dentist': 'healthcare.dentist'
};

export const DEFAULT_RADIUS_KM = 10;
export const MAX_RADIUS_KM = 50;
export const MAX_RESULTS = 15;

function apiKey(): string {
	const key = env.GEOAPIFY_API_KEY ?? import.meta.env.GEOAPIFY_API_KEY ?? '';
	if (!key) {
		throw new Error(
			'GEOAPIFY_API_KEY is not configured. Add it to the server environment (never to client code).'
		);
	}
	return key;
}

async function geoFetchJson(url: string): Promise<unknown> {
	const res = await fetch(url);
	if (!res.ok) {
		const text = await res.text().catch(() => '');
		throw new Error(`Lead search request failed (${res.status}). ${text.slice(0, 160)}`);
	}
	return res.json() as Promise<unknown>;
}

export interface GeoPoint {
	lon: number;
	lat: number;
	label: string;
	/** Geoapify boundary id, present for area results (city/state/country…). */
	placeId?: string;
	/** Raw geocode result_type ('administrative', 'street', 'amenity', …). */
	resultType?: string;
}

/** Turn a free-text location ("Ikeja, Lagos") into coordinates. */
export async function geocodeLocation(query: string): Promise<GeoPoint> {
	const url =
		`${GEOCODE_URL}?text=${encodeURIComponent(query)}` +
		`&limit=1&format=json&apiKey=${encodeURIComponent(apiKey())}`;
	const body = (await geoFetchJson(url)) as {
		results?: {
			lon?: number;
			lat?: number;
			formatted?: string;
			place_id?: string;
			result_type?: string;
		}[];
	};
	const first = body.results?.[0];
	if (typeof first?.lon !== 'number' || typeof first?.lat !== 'number') {
		throw new Error(`Could not find the location "${query}". Try a city or area name.`);
	}
	return {
		lon: first.lon,
		lat: first.lat,
		label: first.formatted ?? query,
		placeId: typeof first.place_id === 'string' ? first.place_id : undefined,
		resultType: typeof first.result_type === 'string' ? first.result_type : undefined
	};
}

/** Geocode result types that describe an area (vs a street/building/POI). */
const AREA_RESULT_TYPES = new Set([
	'administrative',
	'state',
	'country',
	'county',
	'region',
	'city',
	'district',
	'suburb',
	'postcode',
	'neighbourhood',
	'neighborhood'
]);

/** True when the geocoded point is a searchable boundary (e.g. "Texas"). */
export function isAreaPoint(point: GeoPoint): boolean {
	return (
		typeof point.placeId === 'string' &&
		point.placeId.length > 0 &&
		typeof point.resultType === 'string' &&
		AREA_RESULT_TYPES.has(point.resultType.toLowerCase())
	);
}

export interface PlaceSummary {
	place_id: string;
	name?: string;
	city?: string;
	country?: string;
	formatted?: string;
	categories?: string[];
	website?: string;
}

interface PlacesResponse {
	features?: {
		properties?: Record<string, unknown>;
	}[];
}

/**
 * Ordered Places query fragments (filter/bias) for a location search.
 *
 * Why this exists: geocoding a broad area ("Texas") yields one centroid —
 * a hard 10 km circle there routinely contains zero businesses, so a naive
 * circle-only search reports "0 places" for perfectly good locations.
 * Strategy, in order, stopping at the first non-empty result:
 *  - radius given: that circle, then progressively wider circles, then a
 *    proximity-ranked search (nearest places, no hard boundary);
 *  - radius omitted + area result: search inside the named boundary
 *    (filter=place:…), then the default circle, then proximity.
 */
export function planPlacesSearch(point: GeoPoint, radiusKm: number | null): string[] {
	const { lon, lat } = point;
	const prox = `bias=proximity:${lon},${lat}`;
	const circle = (km: number) => `filter=circle:${lon},${lat},${Math.round(km * 1000)}&${prox}`;
	const plans: string[] = [];
	if (radiusKm !== null) {
		plans.push(circle(radiusKm));
		for (const km of [25, 50, 100, 250]) {
			if (km > radiusKm) plans.push(circle(km));
		}
	} else {
		if (isAreaPoint(point)) {
			plans.push(`filter=place:${encodeURIComponent(point.placeId as string)}&${prox}`);
		}
		plans.push(circle(DEFAULT_RADIUS_KM));
	}
	plans.push(prox);
	return plans;
}

async function fetchPlaces(
	categories: string,
	planParams: string,
	limit: number
): Promise<PlaceSummary[]> {
	// categories comes from our whitelist (letters, dots, commas) — send raw
	// like the Geoapify docs examples; encoding commas can break list parsing.
	const url =
		`${PLACES_URL}?categories=${categories}` +
		`&${planParams}&limit=${limit}&apiKey=${encodeURIComponent(apiKey())}`;
	const body = (await geoFetchJson(url)) as PlacesResponse;
	return (body.features ?? [])
		.map((f) => f.properties ?? {})
		.filter((p) => typeof p.place_id === 'string')
		.map((p) => ({
			place_id: p.place_id as string,
			name: typeof p.name === 'string' ? p.name : undefined,
			city: typeof p.city === 'string' ? p.city : undefined,
			country: typeof p.country === 'string' ? p.country : undefined,
			formatted: typeof p.formatted === 'string' ? p.formatted : undefined,
			categories: Array.isArray(p.categories) ? (p.categories as string[]) : undefined,
			website: typeof p.website === 'string' ? p.website : undefined
		}));
}

/** Places search inside a circle, ordered by proximity. */
export async function searchPlaces(
	point: GeoPoint,
	categories: string,
	radiusKm: number,
	limit: number
): Promise<PlaceSummary[]> {
	return fetchPlaces(
		categories,
		`filter=circle:${point.lon},${point.lat},${Math.round(radiusKm * 1000)}` +
			`&bias=proximity:${point.lon},${point.lat}`,
		limit
	);
}

/**
 * Find places for a location, following planPlacesSearch until a strategy
 * returns results. `radiusKm: null` means the user left radius optional.
 */
export async function findPlacesNear(
	point: GeoPoint,
	categories: string,
	radiusKm: number | null,
	limit: number
): Promise<PlaceSummary[]> {
	for (const params of planPlacesSearch(point, radiusKm)) {
		const places = await fetchPlaces(categories, params, limit);
		if (places.length > 0) return places;
	}
	return [];
}

export interface PlaceDetails {
	website?: string;
	phone?: string;
	email?: string;
}

/** Extra contact fields for one place (website/phone/email when published). */
export async function fetchPlaceDetails(placeId: string): Promise<PlaceDetails> {
	const url = `${DETAILS_URL}?id=${encodeURIComponent(placeId)}&apiKey=${encodeURIComponent(apiKey())}`;
	const body = (await geoFetchJson(url)) as {
		features?: { properties?: Record<string, unknown> }[];
	};
	const props = body.features?.[0]?.properties ?? {};
	const contact = (props.contact ?? {}) as Record<string, unknown>;
	const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined);
	return {
		website:
			str(props.website) ??
			(Array.isArray(props.website_other) ? str(props.website_other[0]) : undefined),
		phone: str(contact.phone),
		email: str(contact.email)
	};
}

export interface GeneratedLead {
	business_name: string;
	business_category: string | null;
	city: string | null;
	country: string | null;
	phone_number: string | null;
	email: string | null;
	website_url: string | null;
	source_url: string | null;
	notes: string | null;
}

const GENERIC_NAMES = /^(building|house|shop|store|office|parking|unnamed)$/i;
const PLACEHOLDER_NAME = /^\[.*\]$/;

/** Map a Geoapify place (+ optional details) to a marketing_list row draft. */
export function mapPlaceToLead(
	place: PlaceSummary,
	details: PlaceDetails | null,
	orgId: string
): (GeneratedLead & { created_by: string }) | null {
	const rawName = (place.name ?? '').trim();
	const name =
		rawName && !GENERIC_NAMES.test(rawName) && !PLACEHOLDER_NAME.test(rawName) ? rawName : null;
	if (!name) return null;
	const website = details?.website ?? place.website ?? null;
	const email = details?.email ?? null;
	return {
		business_name: name,
		business_category: place.categories?.[0] ?? null,
		city: place.city ?? null,
		country: place.country ?? null,
		phone_number: details?.phone ?? null,
		email,
		website_url: website,
		source_url: website,
		// No provider branding in stored notes — the dashboard never exposes
		// which service sourced a lead; keep only the human-readable address.
		notes: place.formatted ?? null,
		created_by: orgId
	};
}

/** Stable dedupe key: website host when known, else lowercased name+city. */
export function leadDedupeKey(lead: {
	website_url?: string | null;
	business_name?: string;
	city?: string | null;
}): string | null {
	const host = (() => {
		try {
			return lead.website_url
				? new URL(lead.website_url).hostname.replace(/^www\./, '').toLowerCase()
				: '';
		} catch {
			return '';
		}
	})();
	if (host) return `web:${host}`;
	const name = (lead.business_name ?? '').trim().toLowerCase();
	if (!name) return null;
	return `name:${name}|${(lead.city ?? '').trim().toLowerCase()}`;
}
