// Server-only WhatsApp notifications (Meta Cloud API).
// Used for terminal payment alerts to shop staff. When the WhatsApp env vars
// are not configured this is a logged no-op — staff numbers are still stored
// so alerts start working the moment credentials are added.
import type { SupabaseClient } from '@supabase/supabase-js';
import { env } from '$env/dynamic/private';
import { normalizeNigerianWhatsApp } from '$lib/payments/paystack';

function whatsappConfig(): { token: string; phoneNumberId: string } | null {
	const token = (env.WHATSAPP_ACCESS_TOKEN ?? import.meta.env.WHATSAPP_ACCESS_TOKEN ?? '').trim();
	const phoneNumberId = (
		env.WHATSAPP_PHONE_NUMBER_ID ??
		import.meta.env.WHATSAPP_PHONE_NUMBER_ID ??
		''
	).trim();
	return token && phoneNumberId ? { token, phoneNumberId } : null;
}

/** Send a plain-text WhatsApp message. Returns false (logged) when unconfigured/failed. */
export async function sendWhatsAppText(to: string, message: string): Promise<boolean> {
	const cfg = whatsappConfig();
	const digits = to.replace(/\D/g, '');
	if (!cfg) {
		console.info(`[whatsapp:disabled] would send to ${digits}: ${message}`);
		return false;
	}
	try {
		const res = await fetch(`https://graph.facebook.com/v21.0/${cfg.phoneNumberId}/messages`, {
			method: 'POST',
			signal: AbortSignal.timeout(15_000),
			headers: {
				Authorization: `Bearer ${cfg.token}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({
				messaging_product: 'whatsapp',
				recipient_type: 'individual',
				to: digits,
				type: 'text',
				text: { body: message }
			})
		});
		if (!res.ok) {
			console.error('WhatsApp send failed:', res.status, await res.text().catch(() => ''));
			return false;
		}
		return true;
	} catch (e) {
		console.error('WhatsApp send failed:', e);
		return false;
	}
}

export interface PaymentAlert {
	orgId: string;
	branchId: string | null;
	terminalLabel: string | null;
	amount: number;
	method: string | null;
	invoiceId: string | null;
}

/**
 * Alert staff assigned to the payment's shop who have WhatsApp numbers.
 * Recipients: staff whose primary branch OR junction assignment matches.
 * Never throws — alerts must not fail the payment that triggered them.
 */
export async function notifyStaffPaymentAlert(
	admin: SupabaseClient,
	alert: PaymentAlert
): Promise<number> {
	try {
		const { data: staff } = await admin
			.from('staff')
			.select('id, whatsapp_number, branch_id')
			.eq('org_id', alert.orgId)
			.not('whatsapp_number', 'is', null);
		const rows = (staff ?? []) as {
			id: string;
			whatsapp_number?: string | null;
			branch_id?: string | null;
		}[];
		if (rows.length === 0) return 0;

		let inBranch = rows;
		if (alert.branchId) {
			const branchId = alert.branchId;
			const { data: links } = await admin
				.from('staff_branches')
				.select('staff_id')
				.eq('branch_id', branchId);
			const linked = new Set(((links ?? []) as { staff_id: string }[]).map((l) => l.staff_id));
			inBranch = rows.filter((s) => s.branch_id === branchId || linked.has(s.id));
		}

		const message =
			`Payment received: NGN ${alert.amount.toLocaleString('en-NG', { minimumFractionDigits: 2 })}` +
			(alert.method ? ` via ${alert.method}` : '') +
			(alert.terminalLabel ? ` on ${alert.terminalLabel}` : '') +
			(alert.invoiceId ? ` for invoice ${alert.invoiceId}` : '') +
			`. — BizOne`;
		const seen = new Set<string>();
		let sent = 0;
		for (const s of inBranch) {
			const to = normalizeNigerianWhatsApp(s.whatsapp_number ?? '');
			if (!to || seen.has(to)) continue;
			seen.add(to);
			if (await sendWhatsAppText(to, message)) sent += 1;
		}
		return sent;
	} catch (e) {
		console.error('Staff payment alert failed:', e);
		return 0;
	}
}
