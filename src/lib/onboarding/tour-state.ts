// Browser-side helpers for persisting first-visit tour state.
// The database (profiles.tour_state) is the source of truth; these are thin
// fetch wrappers around POST/DELETE /api/onboarding/tour.

export type TourOutcome = 'done' | 'skipped';

export async function persistTourState(routeKey: string, outcome: TourOutcome): Promise<void> {
	const res = await fetch('/api/onboarding/tour', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ key: routeKey, outcome })
	});
	if (!res.ok) {
		const body = await res.json().catch(() => ({}));
		throw new Error((body as { error?: string }).error || 'Could not save tour progress.');
	}
}

export async function resetAllTours(): Promise<void> {
	const res = await fetch('/api/onboarding/tour', { method: 'DELETE' });
	if (!res.ok) {
		const body = await res.json().catch(() => ({}));
		throw new Error((body as { error?: string }).error || 'Could not reset tours.');
	}
}
