<script lang="ts">
	import { enhance } from '$app/forms';

	let { data, form } = $props();
	let members = $derived(data.members ?? []);
	let canManage = $derived(data.orgRole === 'owner' || data.orgRole === 'admin');
	let resetFor = $state<string | null>(null);
	let creatingUser = $state(false);
	let busyRow = $state<string | null>(null);
	let showCreatePw = $state(false);
	let showResetPw = $state(false);
</script>

<svelte:head>
	<title>Team – Dashboard</title>
</svelte:head>

<div class="mx-auto max-w-5xl" data-tour="page-intro">
	<div class="mb-6">
		<h1 class="text-2xl font-bold text-[var(--text-primary)]">Team & Roles</h1>
		<p class="mt-1 text-sm text-[var(--text-muted)]">
			Fixed roles: <strong>Owner</strong> (full control) · <strong>Admin</strong> (manage team + data) ·
			<strong>Member</strong> (create/edit data) · <strong>Viewer</strong> (read-only). Only your organisation can change these passwords.
		</p>
	</div>

	{#if form?.error}
		<div class="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{form.error}</div>
	{/if}
	{#if form?.success}
		<div class="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{form.success}</div>
	{/if}

	{#if canManage}
		<div class="mb-6 rounded-2xl border border-[var(--border)] bg-white p-6" data-tour="create-user">
			<h2 class="mb-1 text-sm font-semibold text-[var(--text-primary)]">Create organisation user</h2>
			<p class="mb-4 text-xs text-[var(--text-muted)]">Users are created with email + password by the organisation. Share the password securely — it can only be changed here.</p>
			<form
				method="POST"
				action="?/createUser"
				use:enhance={() => {
					creatingUser = true;
					return async ({ update }) => {
						await update();
						creatingUser = false;
					};
				}}
				class="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
			>
				<input name="full_name" required placeholder="Full name" disabled={creatingUser} class="rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm disabled:opacity-60" />
				<input name="email" type="email" required placeholder="Email" disabled={creatingUser} class="rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm disabled:opacity-60" />
				<div class="relative">
					<input
						name="password"
						type={showCreatePw ? 'text' : 'password'}
						required
						minlength="8"
						placeholder="Temp password (8+ chars)"
						disabled={creatingUser}
						class="w-full rounded-xl border border-[var(--border)] bg-white py-2.5 pl-3 pr-10 text-sm disabled:opacity-60"
					/>
					<button
						type="button"
						onclick={() => (showCreatePw = !showCreatePw)}
						class="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
						aria-label={showCreatePw ? 'Hide password' : 'Show password'}
						tabindex="-1"
					>
						{#if showCreatePw}
							<svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c4.73 0 8.847-2.902 10.054-7.086.064-.187.064-.374 0-.561C20.846 7.903 16.73 5 12 5M15 12a3 3 0 11-6 0 3 3 0 016 0" /></svg>
						{:else}
							<svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" /><path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
						{/if}
					</button>
				</div>
				<select name="role" disabled={creatingUser} class="rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm disabled:opacity-60">
					<option value="member">Member</option>
					<option value="admin">Admin</option>
					<option value="viewer">Viewer</option>
				</select>
				<button type="submit" disabled={creatingUser} class="rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60">{creatingUser ? 'Creating…' : 'Create user'}</button>
			</form>
		</div>
	{/if}

	<div class="overflow-hidden rounded-2xl border border-[var(--border)] bg-white">
		<div class="overflow-x-auto">
			<table class="w-full text-left text-sm">
				<thead>
					<tr class="border-b border-[var(--border)] bg-[var(--surface)]">
						<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">Name</th>
						<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">Email</th>
						<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">Role</th>
						<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">Joined</th>
						{#if canManage}<th class="px-4 py-3 font-medium text-[var(--text-secondary)]">Actions</th>{/if}
					</tr>
				</thead>
				<tbody>
					{#each members as m}
						<tr class="border-b border-[var(--border)] last:border-0">
							<td class="px-4 py-3 font-medium text-[var(--text-primary)]">{m.full_name || '—'}</td>
							<td class="px-4 py-3 text-[var(--text-secondary)]">{m.email || '—'}</td>
							<td class="px-4 py-3">
								{#if canManage}
									<form
										method="POST"
										action="?/updateRole"
										use:enhance={() => {
											busyRow = `role-${m.user_id}`;
											return async ({ update }) => {
												await update();
												busyRow = null;
											};
										}}
									>
										<input type="hidden" name="user_id" value={m.user_id} />
										<select name="role" onchange={(e) => (e.currentTarget.form as HTMLFormElement).requestSubmit()} class="rounded-lg border border-[var(--border)] bg-white px-2 py-1 text-xs disabled:opacity-60" disabled={(m.role === 'owner' && data.orgRole !== 'owner') || busyRow === `role-${m.user_id}`}>
											{#each ['owner', 'admin', 'member', 'viewer'] as r}
												<option value={r} selected={m.role === r}>{r}</option>
											{/each}
										</select>
									</form>
								{:else}
									<span class="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium capitalize text-slate-600">{m.role}</span>
								{/if}
							</td>
							<td class="px-4 py-3 text-xs text-[var(--text-muted)]">{m.created_at ? new Date(m.created_at).toLocaleDateString() : '—'}</td>
							{#if canManage}
								<td class="px-4 py-3">
									<div class="flex flex-wrap items-center gap-2">
										<form method="POST" action="?/removeMember" use:enhance>
											<input type="hidden" name="user_id" value={m.user_id} />
											<button type="submit" class="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50">Remove</button>
										</form>
										<button type="button" onclick={() => (resetFor = resetFor === m.user_id ? null : m.user_id)} class="rounded-lg border border-[var(--border)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--surface)]">
											Reset password
										</button>
									</div>
									{#if resetFor === m.user_id}
										<form method="POST" action="?/resetPassword" use:enhance class="mt-2 flex gap-2">
											<input type="hidden" name="user_id" value={m.user_id} />
											<input name="password" type="password" required minlength="8" placeholder="New password" class="w-36 rounded-lg border border-[var(--border)] px-2 py-1 text-xs" />
											<button type="submit" class="rounded-lg bg-[var(--brand)] px-2.5 py-1 text-xs font-semibold text-white">Save</button>
										</form>
									{/if}
								</td>
							{/if}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
		{#if members.length === 0}
			<p class="py-8 text-center text-sm text-[var(--text-muted)]">No members yet.</p>
		{/if}
	</div>
</div>
