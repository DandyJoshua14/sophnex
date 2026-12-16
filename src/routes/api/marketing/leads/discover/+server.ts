import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createAdminClient, createClient } from '$lib/supabase/server';
import { getRoleForOrg, getUserMemberships, resolveActiveOrgId } from '$lib/organisations/orgs';
import { canWrite } from '$lib/organisations/roles';
import {
	LEAD_CATEGORIES,
	MAX_RADIUS_KM,
	MAX_RESULTS,
	DEFAULT_RADIUS_KM,
	fetchPlaceDetails,
	geocodeLocation,
	leadDedupeKey,
	mapPlaceToLead,
	searchPlaces
} from '$lib/marketing/geoapify';

/**
 * Generate leads without the extension: POST /api/marketing/leads/discover
 * { location, category, radiusKm? } -> geocode -> Places circle search ->
 * details enrichment -> deduped inserts tagged to the active org.
 * Source: Geoapify (source_platform), found via the dashboard generator
 * (collection_method), so extension rows stay distinguishable.
 */
export const POST: RequestHandler = async (event) => {
	const supabase = createClient(event);
	const {
		data: { user }
	} = await supabase.auth.getUser();
	if (!user) return json({ error: 'Sign in to generate leads.' }, { status: 401 });

	const admin = createAdminClient();
	const memberships = await getUserMemberships(admin, user.id);
	const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
	if (!activeOrgId || !canWrite(getRoleForOrg(memberships as never, activeOrgId))) {
		return json({ error: 'Your role cannot generate leads.' }, { status: 403 });
	}

	let body: Record<string, unknown>;
	try {
		body = await event.request.json();
	} catch {
		return json({ error: 'Request body must be JSON.' }, { status: 400 });
	}
	const location = String(body.location ?? '')
		.trim()
		.slice(0, 200);
	const category = String(body.category ?? 'all');
	let radiusKm = Number(body.radiusKm ?? DEFAULT_RADIUS_KM);
	if (!location) return json({ error: 'Enter a location (city or area).' }, { status: 400 });
	if (!Object.hasOwn(LEAD_CATEGORIES, category)) {
		return json({ error: 'Unknown business category.' }, { status: 400 });
	}
	if (!Number.isFinite(radiusKm)) radiusKm = DEFAULT_RADIUS_KM;
	radiusKm = Math.min(MAX_RADIUS_KM, Math.max(1, Math.floor(radiusKm)));

	try {
		const point = await geocodeLocation(location);
		const places = await searchPlaces(point, LEAD_CATEGORIES[category], radiusKm, MAX_RESULTS);

		const details = await Promise.all(
			places.map((p) => fetchPlaceDetails(p.place_id).catch(() => null))
		);
		const drafts = places
			.map((p, i) => mapPlaceToLead(p, details[i], activeOrgId))
			.filter((d): d is NonNullable<typeof d> => d !== null);

		// Dedupe against this org's existing leads (website host or name+city).
		const { data: existing } = await admin
			.from('marketing_list')
			.select('website_url, business_name, city')
			.eq('created_by', activeOrgId)
			.limit(2000);
		const seen = new Set(
			(
				(existing ?? []) as {
					website_url?: string | null;
					business_name?: string;
					city?: string | null;
				}[]
			)
				.map(leadDedupeKey)
				.filter((k): k is string => !!k)
		);
		const fresh = drafts.filter((d) => {
			const key = leadDedupeKey(d);
			if (!key || seen.has(key)) return false;
			seen.add(key);
			return true;
		});

		let added = 0;
		if (fresh.length > 0) {
			const rows = fresh.map((d) => ({
				business_name: d.business_name,
				business_category: d.business_category,
				website_url: d.website_url,
				phone_number: d.phone_number,
				city: d.city,
				country: d.country,
				email: d.email,
				email_status: 'unverified',
				source_url: d.source_url,
				source_platform: 'Geoapify',
				collection_method: 'Lead Generator',
				marketing_consent: false,
				lead_status: 'new',
				notes: d.notes,
				created_by: d.created_by
			}));
			const { data: inserted, error } = await admin
				.from('marketing_list')
				.insert(rows)
				.select('id');
			if (error) throw new Error(`Could not save generated leads: ${error.message}`);
			added = (inserted ?? []).length;
		}

		return json({
			added,
			skipped: drafts.length - added,
			searched: point.label,
			total: places.length
		});
	} catch (e) {
		console.error('Geoapify lead generation failed:', e);
		const message = e instanceof Error ? e.message : 'Lead generation failed. Try again.';
		const status = /not configured/i.test(message) ? 500 : 502;
		return json({ error: message }, { status });
	}
};
