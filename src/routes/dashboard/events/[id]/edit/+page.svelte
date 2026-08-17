<script lang="ts">
	import { enhance } from '$app/forms';

	let { data, form } = $props();
	let submitting = $state(false);
	let flyerPreview = $state(data.event.flyer_url ?? '');

	let event = $derived(data.event);

	let tickets = $state(
		data.event.ticket_types?.map((t: { id: string; name: string; price: number; capacity: number | null }) => ({
			id: t.id,
			name: t.name,
			price: String(t.price),
			capacity: t.capacity ? String(t.capacity) : ''
		})) ?? [{ id: '', name: 'General', price: '0', capacity: '' }]
	);

	let customFields = $state(
		data.event.custom_fields?.map((f: { id: string; label: string; field_type: string; required: boolean }) => ({
			id: f.id,
			label: f.label,
			field_type: f.field_type,
			required: f.required
		})) ?? []
	);

	function toDateTimeLocal(value: string | null) {
		if (!value) return '';
		const parsed = new Date(value);
		if (Number.isNaN(parsed.getTime())) return '';
		const pad = (n: number) => String(n).padStart(2, '0');
		return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}T${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`;
	}

	let discountCodes = $state(
		data.event.discount_codes?.map(
			(d: {
				id: string;
				code: string;
				description: string | null;
				discount_type: 'percentage' | 'fixed';
				discount_value: number;
				max_uses: number | null;
				per_email_limit: number | null;
				starts_at: string | null;
				ends_at: string | null;
				active: boolean;
				applicable_ticket_type_ids: string[] | null;
			}) => ({
				id: d.id,
				code: d.code,
				description: d.description ?? '',
				discount_type: d.discount_type,
				discount_value: String(d.discount_value),
				max_uses: d.max_uses ? String(d.max_uses) : '',
				per_email_limit: d.per_email_limit ? String(d.per_email_limit) : '',
				starts_at: toDateTimeLocal(d.starts_at),
				ends_at: toDateTimeLocal(d.ends_at),
				active: d.active,
				applicable_ticket_type_ids: d.applicable_ticket_type_ids ?? []
			})
		) ?? []
	);

	let theme_colour = $state(event.theme_colour);

	function addTicket() { tickets = [...tickets, { id: '', name: '', price: '0', capacity: '' }]; }
	function removeTicket(i: number) { tickets = tickets.filter((_, idx) => idx !== i); }
	function addField() { customFields = [...customFields, { id: '', label: '', field_type: 'text', required: false }]; }
	function removeField(i: number) { customFields = customFields.filter((_, idx) => idx !== i); }
	function addDiscountCode() {
		discountCodes = [
			...discountCodes,
			{
				id: '',
				code: '',
				description: '',
				discount_type: 'percentage',
				discount_value: '10',
				max_uses: '',
				per_email_limit: '',
				starts_at: '',
				ends_at: '',
				active: true,
				applicable_ticket_type_ids: []
			}
		];
	}
	function removeDiscountCode(i: number) { discountCodes = discountCodes.filter((_, idx) => idx !== i); }

	function handleFlyerChange(e: Event) {
		const input = e.target as HTMLInputElement;
		const file = input.files?.[0];
		if (file) {
			const reader = new FileReader();
			reader.onload = () => { flyerPreview = reader.result as string; };
			reader.readAsDataURL(file);
		}
	}

	const presetColours = ['#090138', '#7c3aed', '#2563eb', '#059669', '#d97706', '#dc2626', '#ec4899', '#0891b2'];
</script>

<svelte:head>
	<title>Edit {event.title} – Events</title>
</svelte:head>

<div class="mx-auto max-w-3xl">
	<div class="mb-6">
		<a href="/dashboard/events/{event.id}" class="inline-flex items-center gap-1.5 text-sm text-[var(--text-muted)] hover:text-[var(--brand)]">
			<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" /></svg>
			Back to Event
		</a>
		<h1 class="mt-2 text-2xl font-bold text-[var(--text-primary)]">Edit Event</h1>
	</div>

	{#if form?.error}
		<div class="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">{form.error}</div>
	{/if}

	<form
		method="POST"
		enctype="multipart/form-data"
		use:enhance={() => {
			submitting = true;
			return async ({ update }) => {
				await update();
				submitting = false;
			};
		}}
	>
		<div class="rounded-2xl border border-[var(--border)] bg-white p-6 shadow-[var(--shadow-sm)] space-y-5">
			<h2 class="text-lg font-semibold text-[var(--text-primary)]">Event Details</h2>

			<div>
				<label for="title" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Event Title *</label>
				<input id="title" name="title" type="text" required value={event.title} class="w-full rounded-xl border border-[var(--border)] bg-white px-4 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)]" />
			</div>

			<div>
				<label for="description" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Description</label>
				<textarea id="description" name="description" rows="4" class="w-full rounded-xl border border-[var(--border)] bg-white px-4 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)]">{event.description ?? ''}</textarea>
			</div>

			<div class="grid gap-4 sm:grid-cols-2">
				<div>
					<label for="event_date" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Date *</label>
					<input id="event_date" name="event_date" type="date" required value={event.event_date} class="w-full rounded-xl border border-[var(--border)] bg-white px-4 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)]" />
				</div>
				<div>
					<label for="event_time" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Start Time *</label>
					<input id="event_time" name="event_time" type="time" required value={event.event_time} class="w-full rounded-xl border border-[var(--border)] bg-white px-4 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)]" />
				</div>
			</div>

			<div class="grid gap-4 sm:grid-cols-2">
				<div>
					<label for="event_end_time" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">End Time</label>
					<input id="event_end_time" name="event_end_time" type="time" value={event.event_end_time ?? ''} class="w-full rounded-xl border border-[var(--border)] bg-white px-4 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)]" />
				</div>
				<div>
					<label for="capacity" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Capacity</label>
					<input id="capacity" name="capacity" type="number" min="1" value={event.capacity ?? ''} class="w-full rounded-xl border border-[var(--border)] bg-white px-4 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)]" placeholder="Unlimited" />
				</div>
			</div>

			<div class="grid gap-4 sm:grid-cols-2">
				<div>
					<label for="venue_name" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Venue Name</label>
					<input id="venue_name" name="venue_name" type="text" value={event.venue_name ?? ''} class="w-full rounded-xl border border-[var(--border)] bg-white px-4 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)]" />
				</div>
				<div>
					<label for="venue_address" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Venue Address</label>
					<input id="venue_address" name="venue_address" type="text" value={event.venue_address ?? ''} class="w-full rounded-xl border border-[var(--border)] bg-white px-4 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)]" />
				</div>
			</div>

			<div>
				<label class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Event Flyer</label>
				<input type="file" name="flyer" accept="image/*" onchange={handleFlyerChange} class="w-full rounded-xl border border-[var(--border)] bg-white px-4 py-2.5 text-sm text-[var(--text-primary)] file:mr-3 file:rounded-lg file:border-0 file:bg-[var(--brand)] file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-white" />
				{#if flyerPreview}
					<img src={flyerPreview} alt="Preview" class="mt-3 h-32 w-full rounded-xl object-cover" />
				{/if}
			</div>

			<div>
				<label class="mb-2 block text-sm font-medium text-[var(--text-secondary)]">Theme Colour</label>
				<input type="hidden" name="theme_colour" value={theme_colour} />
				<div class="flex flex-wrap gap-2">
					{#each presetColours as c}
						<button type="button" onclick={() => theme_colour = c} class="h-8 w-8 rounded-full border-2 transition-all {theme_colour === c ? 'border-[var(--text-primary)] scale-110' : 'border-transparent hover:scale-105'}" style="background: {c};"></button>
					{/each}
					<label class="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-dashed border-[var(--border)] hover:border-[var(--text-muted)]">
						<input type="color" bind:value={theme_colour} class="sr-only" />
						<svg class="h-4 w-4 text-[var(--text-muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" /></svg>
					</label>
				</div>
			</div>

			<div class="flex items-center gap-3">
				<label class="flex items-center gap-2 cursor-pointer">
					<input type="checkbox" name="waitlist_enabled" checked={event.waitlist_enabled} class="h-4 w-4 rounded border-[var(--border)] text-[var(--brand)] focus:ring-[var(--brand)]" />
					<span class="text-sm text-[var(--text-secondary)]">Enable waitlist when full</span>
				</label>
			</div>

			<div>
				<label for="status" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Status</label>
				<select id="status" name="status" value={event.status} class="w-full rounded-xl border border-[var(--border)] bg-white px-4 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--brand)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)]">
					<option value="draft">Draft</option>
					<option value="published">Published</option>
					<option value="cancelled">Cancelled</option>
					<option value="completed">Completed</option>
				</select>
			</div>
		</div>

		<!-- Ticket Types -->
		<div class="mt-6 rounded-2xl border border-[var(--border)] bg-white p-6 shadow-[var(--shadow-sm)] space-y-5">
			<div class="flex items-center justify-between">
				<h2 class="text-lg font-semibold text-[var(--text-primary)]">Ticket Types</h2>
				<button type="button" onclick={addTicket} class="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--surface)]">
					<svg class="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" /></svg>
					Add Ticket
				</button>
			</div>
		{#each tickets as ticket, i}
			<div class="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
				<div class="flex items-center justify-between">
					<span class="text-xs font-medium text-[var(--text-muted)]">Ticket {i + 1}</span>
					{#if tickets.length > 1}
						<button type="button" onclick={() => removeTicket(i)} class="text-xs text-red-500 hover:text-red-700">Remove</button>
					{/if}
				</div>
				{#if ticket.id}
					<input type="hidden" name="ticket_id" value={ticket.id} />
				{/if}
					<div class="grid gap-3 sm:grid-cols-3">
						<div>
							<label class="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Name</label>
							<input name="ticket_name" type="text" bind:value={ticket.name} required class="w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-sm focus:border-[var(--brand)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)]" />
						</div>
						<div>
							<label class="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Price (₦)</label>
							<input name="ticket_price" type="number" min="0" step="0.01" bind:value={ticket.price} class="w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-sm focus:border-[var(--brand)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)]" />
						</div>
						<div>
							<label class="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Capacity</label>
							<input name="ticket_capacity" type="number" min="1" bind:value={ticket.capacity} class="w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-sm focus:border-[var(--brand)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)]" placeholder="Unlimited" />
						</div>
					</div>
				</div>
			{/each}
		</div>

		<!-- Custom Fields -->
		<div class="mt-6 rounded-2xl border border-[var(--border)] bg-white p-6 shadow-[var(--shadow-sm)] space-y-5">
			<div class="flex items-center justify-between">
				<h2 class="text-lg font-semibold text-[var(--text-primary)]">Custom Registration Fields</h2>
				<button type="button" onclick={addField} class="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--surface)]">
					<svg class="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" /></svg>
					Add Field
				</button>
			</div>
			{#each customFields as field, i}
				<div class="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
					<div class="flex items-center justify-between">
						<span class="text-xs font-medium text-[var(--text-muted)]">Field {i + 1}</span>
						<button type="button" onclick={() => removeField(i)} class="text-xs text-red-500 hover:text-red-700">Remove</button>
					</div>
					<div class="grid gap-3 sm:grid-cols-2">
						<div>
							<label class="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Label</label>
							<input bind:value={field.label} required class="w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-sm focus:border-[var(--brand)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)]" />
						</div>
						<div>
							<label class="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Type</label>
							<select bind:value={field.field_type} class="w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-sm focus:border-[var(--brand)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)]">
								<option value="text">Text</option>
								<option value="email">Email</option>
								<option value="phone">Phone</option>
								<option value="number">Number</option>
								<option value="select">Dropdown</option>
								<option value="checkbox">Checkbox</option>
								<option value="textarea">Long Text</option>
							</select>
						</div>
					</div>
					<label class="flex items-center gap-2 cursor-pointer">
						<input type="checkbox" bind:checked={field.required} class="h-4 w-4 rounded border-[var(--border)] text-[var(--brand)] focus:ring-[var(--brand)]" />
						<span class="text-xs text-[var(--text-secondary)]">Required</span>
					</label>
					<input type="hidden" name="field_label" value={field.label} />
					<input type="hidden" name="field_type" value={field.field_type} />
					<input type="hidden" name="field_required_{i}" value={field.required ? 'on' : ''} />
					{#if field.id}
						<input type="hidden" name="field_id" value={field.id} />
					{/if}
				</div>
			{/each}
		</div>

		<!-- Discount Codes -->
		<div class="mt-6 rounded-2xl border border-[var(--border)] bg-white p-6 shadow-[var(--shadow-sm)] space-y-5">
			<div class="flex items-center justify-between">
				<div>
					<h2 class="text-lg font-semibold text-[var(--text-primary)]">Discount Codes</h2>
					<p class="text-xs text-[var(--text-muted)]">One code can be applied per registration</p>
				</div>
				<button type="button" onclick={addDiscountCode} class="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--surface)]">
					<svg class="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" /></svg>
					Add Code
				</button>
			</div>

			{#if discountCodes.length === 0}
				<p class="rounded-xl border border-dashed border-[var(--border)] py-6 text-center text-sm text-[var(--text-muted)]">No discount codes configured</p>
			{/if}

			{#each discountCodes as discount, i}
				<div class="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
					<div class="flex items-center justify-between">
						<span class="text-xs font-medium text-[var(--text-muted)]">Code {i + 1}</span>
						<button type="button" onclick={() => removeDiscountCode(i)} class="text-xs text-red-500 hover:text-red-700">Remove</button>
					</div>

					<input type="hidden" name="discount_id" value={discount.id} />

					<div class="grid gap-3 sm:grid-cols-2">
						<div>
							<label class="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Code</label>
							<input name="discount_code" type="text" bind:value={discount.code} placeholder="EARLYBIRD20" class="w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-sm uppercase focus:border-[var(--brand)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)]" />
						</div>
						<div>
							<label class="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Description</label>
							<input name="discount_description" type="text" bind:value={discount.description} placeholder="Launch promo" class="w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-sm focus:border-[var(--brand)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)]" />
						</div>
					</div>

					<div class="grid gap-3 sm:grid-cols-4">
						<div>
							<label class="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Type</label>
							<select name="discount_type" bind:value={discount.discount_type} class="w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-sm focus:border-[var(--brand)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)]">
								<option value="percentage">Percentage</option>
								<option value="fixed">Fixed amount</option>
							</select>
						</div>
						<div>
							<label class="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Value</label>
							<input name="discount_value" type="number" min="0" step={discount.discount_type === 'percentage' ? '1' : '0.01'} bind:value={discount.discount_value} class="w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-sm focus:border-[var(--brand)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)]" />
						</div>
						<div>
							<label class="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Max uses</label>
							<input name="discount_max_uses" type="number" min="1" bind:value={discount.max_uses} placeholder="Unlimited" class="w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-sm focus:border-[var(--brand)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)]" />
						</div>
						<div>
							<label class="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Per email</label>
							<input name="discount_per_email_limit" type="number" min="1" bind:value={discount.per_email_limit} placeholder="Unlimited" class="w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-sm focus:border-[var(--brand)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)]" />
						</div>
					</div>

					<div class="grid gap-3 sm:grid-cols-2">
						<div>
							<label class="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Starts at</label>
							<input name="discount_starts_at" type="datetime-local" bind:value={discount.starts_at} class="w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-sm focus:border-[var(--brand)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)]" />
						</div>
						<div>
							<label class="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Ends at</label>
							<input name="discount_ends_at" type="datetime-local" bind:value={discount.ends_at} class="w-full rounded-lg border border-[var(--border)] bg-white px-3 py-2 text-sm focus:border-[var(--brand)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)]" />
						</div>
					</div>

					<div>
						<p class="mb-1 block text-xs font-medium text-[var(--text-secondary)]">Valid tickets (optional)</p>
						<div class="flex flex-wrap gap-2">
							{#each tickets as ticket}
								{#if ticket.id}
									<label class="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-white px-2.5 py-1.5 text-xs text-[var(--text-secondary)]">
										<input type="checkbox" name={`discount_tickets_${i}`} value={ticket.id} checked={discount.applicable_ticket_type_ids.includes(ticket.id)} onchange={(e) => {
											const checked = (e.target as HTMLInputElement).checked;
											discount.applicable_ticket_type_ids = checked
												? [...discount.applicable_ticket_type_ids, ticket.id]
												: discount.applicable_ticket_type_ids.filter((id: string) => id !== ticket.id);
										}} class="h-3.5 w-3.5 rounded border-[var(--border)] text-[var(--brand)]" />
										{ticket.name || 'Untitled ticket'}
									</label>
								{/if}
							{/each}
						</div>
					</div>

					<label class="flex items-center gap-2 cursor-pointer">
						<input type="checkbox" name={`discount_active_${i}`} bind:checked={discount.active} class="h-4 w-4 rounded border-[var(--border)] text-[var(--brand)] focus:ring-[var(--brand)]" />
						<span class="text-xs text-[var(--text-secondary)]">Active</span>
					</label>
				</div>
			{/each}
		</div>

		<div class="mt-6 flex justify-end gap-2">
			<a href="/dashboard/events/{event.id}" class="rounded-xl border border-[var(--border)] px-6 py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--surface)]">Cancel</a>
			<button type="submit" class="rounded-xl px-6 py-2.5 text-sm font-semibold text-white" style="background: {theme_colour};" disabled={submitting}>
				{submitting ? 'Saving...' : 'Save Changes'}
			</button>
		</div>
	</form>
</div>
