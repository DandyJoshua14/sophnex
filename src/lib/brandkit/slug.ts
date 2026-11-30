// Shared slug helpers for Brand Kit publishing — client-safe (pure).
// The same rules run in the browser (auto-suggest + availability check)
// and on the server (final authority), so the two can never disagree.

export const MAX_SLUG_LENGTH = 60;

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Lowercase, non-alphanumerics → hyphens, trimmed, capped at 60 chars. */
export function slugify(name: string): string {
	return (
		name
			.toLowerCase()
			.trim()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-+|-+$/g, '')
			.slice(0, MAX_SLUG_LENGTH) || `site-${Date.now().toString(36)}`
	);
}

/** True when the slug is usable in a URL and matches the publish form rules. */
export function isValidSlug(slug: string): boolean {
	return slug.length > 0 && slug.length <= MAX_SLUG_LENGTH && SLUG_PATTERN.test(slug);
}

function randomSuffix(): string {
	return Math.random().toString(36).slice(2, 6);
}

/**
 * Suggest the first free slug for a base: base, base-<rand>, base-2 ….
 * `taken` reports whether a candidate is unavailable. Bounded — at most
 * `attempts` probes, then a random-suffixed fallback that is returned
 * unchecked (the DB unique constraint + server retry remain authoritative).
 */
export async function suggestFreeSlug(
	base: string,
	taken: (candidate: string) => Promise<boolean>,
	attempts = 10
): Promise<{ available: boolean; suggestion: string }> {
	const clean = slugify(base);
	if (!(await taken(clean))) return { available: true, suggestion: clean };
	for (let i = 2; i <= attempts; i++) {
		const candidate = `${clean}-${i}`;
		if (!(await taken(candidate))) return { available: false, suggestion: candidate };
	}
	return { available: false, suggestion: `${clean}-${randomSuffix()}` };
}

/** Random-suffixed variant used for server-side conflict retries. */
export function suffixedSlug(base: string): string {
	const clean = slugify(base);
	const suffix = `-${randomSuffix()}`;
	return (clean + suffix).slice(0, MAX_SLUG_LENGTH) || `site-${randomSuffix()}`;
}
