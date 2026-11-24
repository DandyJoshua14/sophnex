// User-facing error sanitizer. Database/RLS internals (table and column
// names, policy names, Postgres codes) must never reach the UI — this is a
// multi-tenant SaaS product, not an internal tool. Raw errors are still
// logged server-side at the call site via console.error.

const INTERNAL_PATTERNS = [
	/relation\s+"?[\w.]+/i, // relation "public.foo" does not exist
	/column\s+[\w.]+\s+does not exist/i,
	/\bpolicy\b/i,
	/permission denied/i,
	/row-level security/i,
	/\bJWT\b/i,
	/PGRST\d*/i,
	/\b42\d{3}\b/, // Postgres error classes incl. 42P17 recursion, 42703 undefined column
	/\bP0\d{3}\b/,
	/violates .*constraint/i,
	/duplicate key/i, // handled with a friendlier message below
	/42P01/i,
	/schema cache/i,
	/supabase/i,
	/PostgREST/i,
	/operator does not exist/i,
	/syntax error/i,
	/bucket/i,
	/function\s+[\w.]+\s+does not exist/i
];

const ALREADY_EXISTS = /duplicate key|already exists|unique constraint/i;

export function friendlyError(
	error: unknown,
	fallback = 'Something went wrong. Please try again.'
): string {
	const message = error instanceof Error ? error.message : String(error ?? '');
	if (!message) return fallback;
	if (ALREADY_EXISTS.test(message)) {
		return 'This already exists. Please check for duplicates and try again.';
	}
	if (INTERNAL_PATTERNS.some((re) => re.test(message))) return fallback;
	// Short, plain messages are safe to show (validation, permission wording).
	return message.length <= 160 ? message : fallback;
}
