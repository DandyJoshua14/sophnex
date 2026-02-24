<script lang="ts" generics="T">
	interface Column<T> {
		key: string;
		label: string;
		class?: string;
		format?: (row: T) => string | number;
		sortKey?: string;
	}
	interface Props {
		columns: Column<T>[];
		rows: T[];
		keyField: keyof T | string;
		emptyMessage?: string;
		sortKey?: string;
		sortDir?: 'asc' | 'desc';
		onsort?: (key: string) => void;
	}

	let { columns, rows, keyField, emptyMessage = 'No data', sortKey, sortDir, onsort }: Props = $props();

	function getKey(row: T) {
		const k = keyField as string;
		return (row as Record<string, unknown>)[k] as string | number;
	}
</script>

<div class="overflow-x-auto rounded-lg border border-slate-200 bg-white">
	<table class="min-w-full divide-y divide-slate-200 text-left text-sm">
		<thead class="bg-slate-50">
			<tr>
				{#each columns as col}
					<th
						scope="col"
						class="px-4 py-3 font-semibold text-slate-700 {col.class ?? ''}"
					>
						{#if col.sortKey && onsort}
							<button
								type="button"
								onclick={() => onsort(col.sortKey!)}
								class="flex items-center gap-1 hover:text-slate-900"
							>
								{col.label}
								{#if sortKey === col.sortKey}
									{sortDir === 'asc' ? '↑' : '↓'}
								{/if}
							</button>
						{:else}
							{col.label}
						{/if}
					</th>
				{/each}
			</tr>
		</thead>
		<tbody class="divide-y divide-slate-200 bg-white">
			{#if rows.length === 0}
				<tr>
					<td colspan={columns.length} class="px-4 py-8 text-center text-slate-500">
						{emptyMessage}
					</td>
				</tr>
			{:else}
				{#each rows as row (getKey(row))}
					<tr class="hover:bg-slate-50/50">
						{#each columns as col}
							<td class="px-4 py-3 text-slate-800 {col.class ?? ''}">
								{col.format ? col.format(row) : (row as Record<string, unknown>)[col.key] ?? '—'}
							</td>
						{/each}
					</tr>
				{/each}
			{/if}
		</tbody>
	</table>
</div>
