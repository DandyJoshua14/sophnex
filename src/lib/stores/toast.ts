import { writable } from 'svelte/store';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastMessage {
	id: number;
	type: ToastType;
	message: string;
}

let count = 0;
const { subscribe, update } = writable<ToastMessage[]>([]);

export const toasts = { subscribe };

export const toast = {
	success(message: string) {
		this.add('success', message);
	},
	error(message: string) {
		this.add('error', message);
	},
	info(message: string) {
		this.add('info', message);
	},
	add(type: ToastType, message: string) {
		const id = ++count;
		update((list) => [...list, { id, type, message }]);
		setTimeout(() => {
			update((list) => list.filter((t) => t.id !== id));
		}, 4000);
	},
	dismiss(id: number) {
		update((list) => list.filter((t) => t.id !== id));
	}
};
