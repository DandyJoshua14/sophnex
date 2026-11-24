// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
import type { Session, User } from '@supabase/supabase-js';

declare global {
	namespace App {
		// interface Error {}
		interface Locals {
			session: Session | null;
			user: User | null;
			activeOrgId: string | null;
			orgRole: string | null;
		}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}
export {};
