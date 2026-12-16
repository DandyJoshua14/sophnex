import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createAdminClient, createClient } from '$lib/supabase/server';
import { getRoleForOrg, getUserMemberships, resolveActiveOrgId } from '$lib/organisations/orgs';
import { canWrite } from '$lib/organisations/roles';
import {
	LEAD_CATEGORIES,
	MAX_RADIUS_KM,
	MAX_RESULTS,
	fetchPlaceDetails,
	findPlacesNear,
	geocodeLocation,
	leadDedupeKey,
	mapPlaceToLead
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
	if (!location) return json({ error: 'Enter a location (city or area).' }, { status: 400 });
	if (!Object.hasOwn(LEAD_CATEGORIES, category)) {
		return json({ error: 'Unknown business category.' }, { status: 400 });
	}
	// Radius is optional: omitted -> null (area-aware search in findPlacesNear);
	// provided -> clamped hard circle first, widening only if it comes back empty.
	const radiusProvided =
		body.radiusKm !== undefined && body.radiusKm !== null && body.radiusKm !== '';
	let radiusKm: number | null = null;
	if (radiusProvided) {
		const parsed = Number(body.radiusKm);
		if (Number.isFinite(parsed)) {
			radiusKm = Math.min(MAX_RADIUS_KM, Math.max(1, Math.floor(parsed)));
		}
	}

	try {
		const point = await geocodeLocation(location);
		const places = await findPlacesNear(point, LEAD_CATEGORIES[category], radiusKm, MAX_RESULTS);

		const details = await Promise.all(
			places.map((p) => fetchPlaceDetails(p.place_id).catch(() => null))
		);
		const drafts = places
			.map((p, i) => mapPlaceToLead(p, details[i], activeOrgId))
			.filter((d): d is NonNullable<typeof d> => d !== null);

		// Dedupe against this org's existing leads (website host or name+city,
		// plus email — the table carries a global unique constraint on email,
		// so a cross-org email collision must also be skipped, not fail).
		const emailKey = (e?: string | null) => (e?.trim() ? `email:${e.trim().toLowerCase()}` : null);
		const { data: existing } = await admin
			.from('marketing_list')
			.select('website_url, business_name, city, email')
			.eq('created_by', activeOrgId)
			.limit(2000);
		const seen = new Set<string>();
		for (const row of (existing ?? []) as {
			website_url?: string | null;
			business_name?: string;
			city?: string | null;
			email?: string | null;
		}[]) {
			const k = leadDedupeKey(row);
			if (k) seen.add(k);
			const ek = emailKey(row.email);
			if (ek) seen.add(ek);
		}
		const fresh = drafts.filter((d) => {
			const key = leadDedupeKey(d);
			if (!key || seen.has(key)) return false;
			const ek = emailKey(d.email);
			if (ek && seen.has(ek)) return false;
			seen.add(key);
			if (ek) seen.add(ek);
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
			// Per-row inserts: one duplicate (e.g. the global email-unique
			// constraint hit by another org's lead) must not sink the batch.
			for (const row of rows) {
				const { error } = await admin.from('marketing_list').insert(row).select('id');
				if (error) {
					console.warn(
						'Skipping generated lead (probably a duplicate key):',
						row.business_name,
						error.message
					);
					continue;
				}
				added += 1;
			}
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
