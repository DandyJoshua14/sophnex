<script lang="ts">
	import { enhance } from '$app/forms';

	let { data, form } = $props();
	let branches = $derived(data.branches ?? []);
	let busy = $state<string | null>(null);
</script>

<svelte:head>
	<title>Branches – Dashboard</title>
</svelte:head>

<div class="mx-auto max-w-5xl" data-tour="page-intro">
	<h1 class="text-2xl font-bold text-[var(--text-primary)]">Branches</h1>
	<p class="mt-1 text-sm text-[var(--text-muted)]">
		Every shop in one view — status, terminals and locations.
	</p>

	{#if form?.error}
		<div class="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{form.error}</div>
	{/if}
	{#if form?.success}
		<div class="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
			{form.success}
		</div>
	{/if}

	<div class="mt-6 rounded-2xl border border-[var(--border)] bg-white p-6" data-tour="add-form">
		<h2 class="mb-4 text-sm font-semibold text-[var(--text-primary)]">Add branch</h2>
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
				<label for="branch-name" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]"
					>Branch name</label
				>
				<input
					id="branch-name"
					name="name"
					required
					placeholder="e.g. Central Flagship"
					disabled={busy === 'create'}
					class="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm disabled:opacity-60"
				/>
			</div>
			<div>
				<label
					for="branch-district"
					class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">District</label
				>
				<input
					id="branch-district"
					name="district"
					placeholder="e.g. Central district"
					disabled={busy === 'create'}
					class="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm disabled:opacity-60"
				/>
			</div>
			<div>
				<label
					for="branch-status"
					class="mb-1 block text-sm font-medium text-[var(--text-secondary)]">Status</label
				>
				<select
					id="branch-status"
					name="status"
					disabled={busy === 'create'}
					class="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm disabled:opacity-60"
				>
					<option value="online">Online</option>
					<option value="busy">Busy</option>
					<option value="offline">Offline</option>
				</select>
			</div>
			<div class="flex items-end">
				<button
					type="submit"
					disabled={busy === 'create'}
					class="rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
				>
					{busy === 'create' ? 'Adding…' : 'Add branch'}
				</button>
			</div>
		</form>
	</div>

	<div class="mt-6 grid gap-4 sm:grid-cols-2">
		{#each branches as b}
			{@const busyKey = `row-${b.id}`}
			<div class="rounded-2xl border border-[var(--border)] bg-white p-5">
				<div class="flex items-start justify-between gap-3">
					<div>
						<p class="text-sm font-bold text-[var(--text-primary)]">{b.name}</p>
						<p class="text-xs text-[var(--text-muted)]">
							{b.district ?? 'No district'} · {b.terminal_count} terminal{b.terminal_count === 1
								? ''
								: 's'} · {b.staff_count} staff
						</p>
					</div>
					<span
						class="rounded-full px-2 py-0.5 text-[11px] font-medium {b.status === 'online'
							? 'bg-emerald-100 text-emerald-700'
							: b.status === 'busy'
								? 'bg-amber-100 text-amber-700'
								: 'bg-slate-200 text-slate-600'}">{b.status}</span
					>
				</div>
				<div class="mt-4 flex flex-wrap items-center gap-2">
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
						class="flex items-center gap-2"
					>
						<input type="hidden" name="id" value={b.id} />
						<select
							name="status"
							onchange={(e) => (e.currentTarget.form as HTMLFormElement).requestSubmit()}
							disabled={busy === busyKey}
							class="rounded-lg border border-[var(--border)] bg-white px-2 py-1 text-xs disabled:opacity-60"
						>
							{#each ['online', 'busy', 'offline'] as s}
								<option value={s} selected={b.status === s}>{s}</option>
							{/each}
						</select>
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
							if (!confirm(`Delete branch "${b.name}"? Terminals become unassigned.`))
								e.preventDefault();
						}}
					>
						<input type="hidden" name="id" value={b.id} />
						<button
							type="submit"
							disabled={busy === busyKey}
							class="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-60"
						>
							{busy === busyKey ? 'Working…' : 'Delete'}
						</button>
					</form>
				</div>
			</div>
		{:else}
			<p
				class="rounded-2xl border border-dashed border-[var(--border)] bg-white px-4 py-8 text-center text-sm text-[var(--text-muted)] sm:col-span-2"
			>
				No branches yet — add your first shop above.
			</p>
		{/each}
	</div>
</div>
