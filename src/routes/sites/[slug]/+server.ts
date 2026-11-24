import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createAdminClient } from '$lib/supabase/server';

const BUCKET = 'brandkit-sites';

/**
 * Serves a published Brand Kit website. The stored HTML is served verbatim
 * with a sandboxed top-level document: even though the markup was
 * AI-generated, scripts run with an opaque origin and cannot touch the
 * dashboard (cookies, DOM, or navigation of the parent app).
 */
export const GET: RequestHandler = async ({ params }) => {
	const admin = createAdminClient();

	const { data: project } = await admin
		.from('brandkit_projects')
		.select('id, is_published, published_version')
		.eq('slug', params.slug)
		.eq('is_published', true)
		.maybeSingle();

	if (!project) throw error(404, 'Site not found');

	const typed = project as { id: string; published_version: number | null };
	if (typed.published_version == null) throw error(404, 'Site not found');

	const { data: version } = await admin
		.from('brandkit_versions')
		.select('file_path')
		.eq('project_id', typed.id)
		.eq('version_no', typed.published_version)
		.maybeSingle();

	if (!version) throw error(404, 'Site not found');

	const { data: blob, error: dlError } = await admin.storage
		.from(BUCKET)
		.download((version as { file_path: string }).file_path);
	if (dlError || !blob) throw error(404, 'Site not found');

	return new Response(await blob.text(), {
		headers: {
			'Content-Type': 'text/html; charset=utf-8',
			// Sandboxed top-level document: AI-authored markup can run presentation
			// JS but gets an opaque origin — no access to app cookies, storage, or DOM.
			'Content-Security-Policy': 'sandbox allow-scripts;',
			'X-Content-Type-Options': 'nosniff',
			'Cache-Control': 'public, max-age=60'
		}
	});
};
