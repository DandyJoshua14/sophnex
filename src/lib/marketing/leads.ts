// Types + helpers for the shared `public.marketing_list` table.
// Contract owner: AGENTS.md §3. The Chrome extension writes contact fields on
// insert and fill-only enrichment; BizOne owns ONLY the outreach-tracking
// fields (contact_status, last_contacted_at, last_contact_channel,
// contact_count) plus consent/unsubscribe state. Never write extension-owned
// contact fields from the dashboard.

export interface LeadRecord {
	id: string;
	business_name?: string | null;
	business_category?: string | null;
	website_url?: string | null;
	phone_number?: string | null;
	city?: string | null;
	country?: string | null;
	email?: string | null;
	email_status?: string | null;
	source_url?: string | null;
	source_platform?: string | null;
	collection_method?: string | null;
	marketing_consent?: boolean | null;
	consent_source?: string | null;
	consent_at?: string | null;
	unsubscribed_at?: string | null;
	lead_status?: string | null;
	contact_status?: string | null;
	last_contacted_at?: string | null;
	last_contact_channel?: string | null;
	contact_count?: number | null;
	notes?: string | null;
	created_by?: string | null;
	created_at?: string | null;
	updated_at?: string | null;
	[key: string]: unknown;
}

export const CONTACT_CHANNELS = [
	{ id: 'call', label: 'Call' },
	{ id: 'email', label: 'Email' },
	{ id: 'meeting', label: 'Meeting' }
] as const;

export type ContactChannel = (typeof CONTACT_CHANNELS)[number]['id'];

export const CONTACT_STATUSES = ['Not Contacted', 'Contacted'] as const;

export function isContactChannel(value: string): value is ContactChannel {
	return (CONTACT_CHANNELS as readonly { id: string }[]).some((c) => c.id === value);
}

export function contactStatusColor(status: string | null | undefined): string {
	if (status === 'Contacted') return 'bg-emerald-100 text-emerald-700';
	return 'bg-slate-100 text-slate-600';
}

export function channelLabel(channel: string | null | undefined): string {
	return CONTACT_CHANNELS.find((c) => c.id === channel)?.label ?? channel ?? '—';
}

export function leadInitials(name: string | null | undefined): string {
	const clean = (name ?? '').trim();
	if (!clean) return '?';
	const parts = clean.split(/\s+/);
	return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export function formatLeadDate(value: string | null | undefined): string {
	if (!value) return '—';
	const d = new Date(value);
	if (Number.isNaN(d.getTime())) return '—';
	return d.toLocaleString(undefined, {
		year: 'numeric',
		month: 'short',
		day: 'numeric',
		hour: '2-digit',
		minute: '2-digit'
	});
}

export function locationLabel(lead: LeadRecord): string {
	return [lead.city, lead.country].filter(Boolean).join(', ') || '—';
}

export function displayName(lead: LeadRecord): string {
	return lead.business_name?.trim() || lead.website_url || lead.email || 'Unnamed lead';
}
