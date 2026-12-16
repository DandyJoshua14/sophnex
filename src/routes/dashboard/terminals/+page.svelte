<script lang="ts">
	import { enhance } from '$app/forms';

	let { data, form } = $props();
	let terminals = $derived(data.terminals ?? []);
	let branches = $derived(data.branches ?? []);
	let busy = $state<string | null>(null);
	let regKind = $state('physical');
</script>

<svelte:head>
	<title>Terminals – Dashboard</title>
</svelte:head>

<div class="mx-auto max-w-5xl" data-tour="page-intro">
	<h1 class="text-2xl font-bold text-[var(--text-primary)]">POS Terminals</h1>
	<p class="mt-1 text-sm text-[var(--text-muted)]">
		Connect physical terminals to the right shop and see which devices are ready.
	</p>

	{#if form?.error}
		<div class="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{form.error}</div>
	{/if}
	{#if form?.success}
		<div class="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
			{form.success}
		</div>
	{/if}

	<div
		class="mt-6 rounded-2xl border border-[var(--border)] bg-white p-6"
		data-tour="register-form"
	>
		<h2 class="mb-4 text-sm font-semibold text-[var(--text-primary)]">Register terminal</h2>
		<form
			method="POST"
			action="?/create"
			use:enhance={() => {
				busy = 'create';
				return async ({ update }) => {
					await update();
					busy = null;
				};
			}}
			class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
		>
			<div>
				<label
					for="terminal-label"
					class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Terminal label</label
				>
				<input
					id="terminal-label"
					name="label"
					required
					placeholder="e.g. POS-01"
					disabled={busy === 'create'}
					class="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm disabled:opacity-60"
				/>
			</div>
			<div>
				<label
					for="terminal-status"
					class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Status</label
				>
				<select
					id="terminal-status"
					name="status"
					disabled={busy === 'create'}
					class="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm disabled:opacity-60"
				>
					<option value="active">Active</option>
					<option value="inactive">Inactive</option>
				</select>
			</div>
			<div>
				<label
					for="terminal-kind"
					class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Terminal kind</label
				>
				<select
					id="terminal-kind"
					name="kind"
					bind:value={regKind}
					disabled={busy === 'create'}
					title="Physical: POS device on the counter. Virtual: created on Paystack with a dedicated account number (needs a WhatsApp number)."
					class="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm disabled:opacity-60"
				>
					<option value="physical">Physical terminal</option>
					<option value="virtual">Virtual terminal</option>
				</select>
			</div>
			{#if regKind === 'virtual'}
				<div>
					<label
						for="terminal-whatsapp"
						class="mb-1 block text-sm font-medium text-[var(--text-secondary)]"
						>WhatsApp number</label
					>
					<input
						id="terminal-whatsapp"
						name="whatsapp"
						type="tel"
						required
						inputmode="tel"
						placeholder="e.g. 0803 123 4567"
						disabled={busy === 'create'}
						class="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm disabled:opacity-60"
					/>
					<p class="mt-1 text-xs text-[var(--text-muted)]">
						Receives payment alerts on WhatsApp. A Paystack account number is created for this
						terminal.
					</p>
				</div>
			{/if}
			<div class="flex items-end">
				<button
					type="submit"
					disabled={busy === 'create'}
					class="rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
				>
					{busy === 'create' ? 'Registering…' : 'Register'}
				</button>
			</div>
		</form>
		<p class="mt-3 text-xs text-[var(--text-muted)]">
			New terminals start unassigned. Only organisation owners assign them to a shop afterwards
			(Shop column below).
		</p>
	</div>

	<div class="mt-6 overflow-hidden rounded-2xl border border-[var(--border)] bg-white">
		<div class="overflow-x-auto">
			<table class="w-full text-left text-sm">
				<thead>
					<tr class="border-b border-[var(--border)] bg-[var(--surface)]">
						<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">Terminal</th>
						<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">Shop</th>
						<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">Kind</th>
						<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">Status</th>
						<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">Actions</th>
					</tr>
				</thead>
				<tbody>
					{#each terminals as t}
						{@const busyKey = `row-${t.id}`}
						<tr class="border-b border-[var(--border)] last:border-0">
							<td class="px-4 py-3">
								<span class="font-mono font-semibold text-[var(--text-primary)]">{t.label}</span>
								{#if t.virtual_account_number}
									<span
										class="block font-mono text-[11px] text-[var(--text-muted)]"
										title="Paystack dedicated account number"
									>
										{t.virtual_account_number}
									</span>
								{/if}
							</td>
							<td class="px-4 py-3">
								{#if data.canAssignTerminal}
									<form
										method="POST"
										action="?/assign"
										use:enhance={() => {
											busy = busyKey;
											return async ({ update }) => {
												await update();
												busy = null;
											};
										}}
									>
										<input type="hidden" name="id" value={t.id} />
										<select
											name="branch_id"
											aria-label="Assign terminal to shop"
											onchange={(e) => (e.currentTarget.form as HTMLFormElement).requestSubmit()}
											disabled={busy === busyKey}
											class="rounded-lg border border-[var(--border)] bg-white px-2 py-1 text-xs disabled:opacity-60"
										>
											<option value="" selected={!t.branch_id}>Unassigned</option>
											{#each branches as b (b.id)}
												<option value={b.id} selected={t.branch_id === b.id}>{b.name}</option>
											{/each}
										</select>
									</form>
								{:else}
									<span class="text-sm text-[var(--text-secondary)]">{t.branch_name}</span>
								{/if}
							</td>
							<td class="px-4 py-3">
								<span
									class="rounded-full px-2 py-0.5 text-[11px] font-medium {(t.kind ??
										'physical') === 'virtual'
										? 'bg-sky-100 text-sky-700'
										: 'bg-violet-100 text-violet-700'}"
									>{(t.kind ?? 'physical') === 'virtual' ? 'Virtual' : 'Physical'}</span
								>
							</td>
							<td class="px-4 py-3">
								<span
									class="rounded-full px-2 py-0.5 text-[11px] font-medium {t.status === 'active'
										? 'bg-emerald-100 text-emerald-700'
										: 'bg-slate-200 text-slate-600'}">{t.status}</span
								>
							</td>
							<td class="px-4 py-3">
								<div class="flex flex-wrap items-center gap-2">
									<form
										method="POST"
										action="?/setStatus"
										use:enhance={() => {
											busy = busyKey;
											return async ({ update }) => {
												await update();
												busy = null;
											};
										}}
									>
										<input type="hidden" name="id" value={t.id} />
										<input
											type="hidden"
											name="status"
											value={t.status === 'active' ? 'inactive' : 'active'}
										/>
										<button
											type="submit"
											disabled={busy === busyKey}
											class="rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--surface)] disabled:opacity-60"
										>
											{busy === busyKey
												? 'Working…'
												: t.status === 'active'
													? 'Deactivate'
													: 'Activate'}
										</button>
									</form>
									<form
										method="POST"
										action="?/delete"
										use:enhance={() => {
											busy = busyKey;
											return async ({ update }) => {
												await update();
												busy = null;
											};
										}}
										onsubmit={(e) => {
											if (!confirm(`Remove terminal "${t.label}"?`)) e.preventDefault();
										}}
									>
										<input type="hidden" name="id" value={t.id} />
										<button
											type="submit"
											disabled={busy === busyKey}
											class="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-60"
											>Remove</button
										>
									</form>
								</div>
							</td>
						</tr>
					{:else}
						<tr
							><td colspan="4" class="px-4 py-8 text-center text-sm text-[var(--text-muted)]"
								>No terminals yet — register your first POS device above.</td
							></tr
						>
					{/each}
				</tbody>
			</table>
		</div>
	</div>
</div>
