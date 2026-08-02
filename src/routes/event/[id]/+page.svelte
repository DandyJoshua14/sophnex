<script lang="ts">
	import { enhance } from '$app/forms';

	let { data, form } = $props();
	let selectedTicket = $state('');
	let submitting = $state(false);
	let showSuccess = $state(false);

	let event = $derived(data.event);
	let themeColour = $derived(event.theme_colour);
	let ticketTypes = $derived((event.ticket_types ?? []).filter((t: { active: boolean }) => t.active));
	let isPaid = $derived(ticketTypes.some((t: { price: number }) => t.price > 0));

	function getRemaining(ticket: { capacity: number | null; sold_count: number }) {
		if (!ticket.capacity) return null;
		return ticket.capacity - ticket.sold_count;
	}

	function isSoldOut(ticket: { capacity: number | null; sold_count: number }) {
		if (!ticket.capacity) return false;
		return ticket.sold_count >= ticket.capacity;
	}

	$effect(() => {
		if (form?.success) showSuccess = true;
	});
</script>

<svelte:head>
	<title>{event.title} – Register</title>
	<meta property="og:title" content={event.title} />
	{#if event.description}
		<meta property="og:description" content={event.description.slice(0, 160)} />
	{/if}
	{#if event.flyer_url}
		<meta property="og:image" content={event.flyer_url} />
	{/if}
</svelte:head>

<div class="min-h-screen" style="background: {themeColour}08;">
	<!-- Header bar -->
	<div class="w-full py-3" style="background: {themeColour};">
		<div class="mx-auto flex max-w-2xl items-center justify-between px-4">
			<span class="text-sm font-semibold text-white/90">Sophnex One</span>
			<span class="text-xs text-white/60">Register for Event</span>
		</div>
	</div>

	<div class="mx-auto max-w-2xl px-4 py-8">
		{#if showSuccess && form?.success}
			<!-- Success state -->
			<div class="rounded-2xl border bg-white p-8 text-center shadow-sm" style="border-color: {themeColour}30;">
				<div class="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full" style="background: {themeColour}15;">
					<svg class="h-8 w-8" style="color: {themeColour};" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" /></svg>
				</div>
				<h2 class="text-xl font-bold text-gray-900">Registration {form.waitlisted ? 'Waitlisted' : 'Confirmed'}!</h2>
				{#if form.waitlisted}
					<p class="mt-2 text-sm text-gray-500">You're on the waitlist. We'll notify you if a spot opens up.</p>
				{:else}
					<p class="mt-2 text-sm text-gray-500">A confirmation email has been sent to <strong>{form.registration?.email}</strong></p>
				{/if}

				<div class="mt-6 rounded-xl p-4" style="background: {themeColour}08;">
					<p class="text-xs text-gray-400 mb-1">Your check-in code</p>
					<p class="text-2xl font-bold font-mono tracking-widest" style="color: {themeColour};">{form.registration?.check_in_code}</p>
					<p class="mt-2 text-xs text-gray-400">Show this at the event entrance</p>
				</div>

				<div class="mt-6 rounded-xl bg-gray-50 p-4 text-left">
					<h3 class="text-sm font-semibold text-gray-900">{event.title}</h3>
					<p class="mt-1 text-xs text-gray-500">
						{new Date(event.event_date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
						at {(() => { const [h, m] = event.event_time.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`; })()}
					</p>
					{#if event.venue_name}
						<p class="mt-1 text-xs text-gray-500">{event.venue_name}{event.venue_address ? `, ${event.venue_address}` : ''}</p>
					{/if}
				</div>
			</div>
		{:else}
			<!-- Event flyer -->
			{#if event.flyer_url}
				<img src={event.flyer_url} alt={event.title} class="mb-6 w-full rounded-2xl object-cover shadow-sm" style="max-height: 300px;" />
			{/if}

			<!-- Event info -->
			<div class="mb-6">
				<h1 class="text-2xl font-bold text-gray-900">{event.title}</h1>
				<div class="mt-3 flex flex-wrap gap-3 text-sm text-gray-500">
					<span class="inline-flex items-center gap-1.5">
						<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
						{new Date(event.event_date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
					</span>
					<span class="inline-flex items-center gap-1.5">
						<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
						{(() => { const [h, m] = event.event_time.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`; })()}
						{#if event.event_end_time}
							– {(() => { const [h, m] = event.event_end_time.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`; })()}
						{/if}
					</span>
					{#if event.venue_name}
						<span class="inline-flex items-center gap-1.5">
							<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
							{event.venue_name}
						</span>
					{/if}
				</div>
				{#if event.description}
					<p class="mt-4 text-sm leading-relaxed text-gray-600 whitespace-pre-wrap">{event.description}</p>
				{/if}
			</div>

			<!-- Registration form -->
			{#if form?.error}
				<div class="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">{form.error}</div>
			{/if}

			<form
				method="POST"
				action="?/register"
				use:enhance={() => {
					submitting = true;
					return async ({ update }) => {
						await update();
						submitting = false;
					};
				}}
				class="rounded-2xl border bg-white p-6 shadow-sm space-y-5"
				style="border-color: {themeColour}20;"
			>
				<h2 class="text-lg font-semibold text-gray-900">Register</h2>

				<!-- Ticket selection -->
				<div>
					<label class="mb-2 block text-sm font-medium text-gray-700">Select Ticket *</label>
					<div class="space-y-2">
						{#each ticketTypes as ticket}
							{@const remaining = getRemaining(ticket)}
							{@const soldOut = isSoldOut(ticket)}
							<label class="flex items-center gap-3 rounded-xl border p-4 transition-all cursor-pointer {soldOut ? 'opacity-50 cursor-not-allowed' : 'hover:border-gray-400'} {selectedTicket === ticket.id ? 'border-gray-900 bg-gray-50' : 'border-gray-200'}">
								<input
									type="radio"
									name="ticket_type_id"
									value={ticket.id}
									bind:group={selectedTicket}
									disabled={soldOut}
									required
									class="h-4 w-4"
									style="accent-color: {themeColour};"
								/>
								<div class="flex-1">
									<div class="flex items-center justify-between">
										<span class="text-sm font-medium text-gray-900">{ticket.name}</span>
										<span class="text-sm font-semibold" style="color: {themeColour};">
											{ticket.price > 0 ? `₦${ticket.price.toLocaleString()}` : 'Free'}
										</span>
									</div>
									{#if soldOut}
										<span class="text-xs text-red-500">Sold out</span>
									{:else if remaining !== null}
										<span class="text-xs text-gray-400">{remaining} remaining</span>
									{/if}
								</div>
							</label>
						{/each}
					</div>
				</div>

				<!-- Name -->
				<div>
					<label for="full_name" class="mb-1 block text-sm font-medium text-gray-700">Full Name *</label>
					<input id="full_name" name="full_name" type="text" required class="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900" placeholder="John Doe" />
				</div>

				<!-- Email -->
				<div>
					<label for="email" class="mb-1 block text-sm font-medium text-gray-700">Email *</label>
					<input id="email" name="email" type="email" required class="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900" placeholder="you@example.com" />
				</div>

				<!-- Phone -->
				<div>
					<label for="phone" class="mb-1 block text-sm font-medium text-gray-700">Phone</label>
					<input id="phone" name="phone" type="tel" class="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900" placeholder="+234..." />
				</div>

				<!-- Custom fields -->
				{#each event.custom_fields ?? [] as cf}
					<div>
						<label for="cf_{cf.id}" class="mb-1 block text-sm font-medium text-gray-700">
							{cf.label}{cf.required ? ' *' : ''}
						</label>
						{#if cf.field_type === 'textarea'}
							<textarea id="cf_{cf.id}" name="cf_{cf.label}" required={cf.required} rows="3" class="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"></textarea>
						{:else if cf.field_type === 'select'}
							<select id="cf_{cf.id}" name="cf_{cf.label}" required={cf.required} class="w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900">
								<option value="">Select...</option>
								{#each (cf.options ?? []) as opt}
									<option value={opt}>{opt}</option>
								{/each}
							</select>
						{:else if cf.field_type === 'checkbox'}
							<label class="flex items-center gap-2 cursor-pointer">
								<input type="checkbox" id="cf_{cf.id}" name="cf_{cf.label}" class="h-4 w-4 rounded border-gray-300" style="accent-color: {themeColour};" />
								<span class="text-sm text-gray-600">{cf.label}</span>
							</label>
						{:else}
							<input id="cf_{cf.id}" name="cf_{cf.label}" type={cf.field_type === 'phone' ? 'tel' : cf.field_type} required={cf.required} class="w-full rounded-xl border border-gray-200 px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900" placeholder={cf.label} />
						{/if}
					</div>
				{/each}

				<button
					type="submit"
					disabled={submitting || ticketTypes.length > 0 && !selectedTicket}
					class="w-full rounded-xl py-3 text-sm font-semibold text-white transition-all disabled:opacity-50 disabled:cursor-not-allowed"
					style="background: {themeColour};"
				>
					{#if submitting}
						<span class="inline-flex items-center gap-2">
							<svg class="h-4 w-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" /><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
							Processing...
						</span>
					{:else}
						Register{isPaid && selectedTicket ? ' & Pay' : ''}
					{/if}
				</button>

				<p class="text-center text-xs text-gray-400">
					By registering you agree to the event terms. A confirmation email will be sent to your inbox.
				</p>
			</form>

			<!-- Footer -->
			<p class="mt-8 text-center text-xs text-gray-400">
				Powered by <strong style="color: {themeColour};">Sophnex One</strong>
			</p>
		{/if}
	</div>
</div>
