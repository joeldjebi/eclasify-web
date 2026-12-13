/** Bannières douces façon notification iOS (une à la fois, ~3,5 s). */
type Toast = { id: number; text: string; action?: { label: string; run: () => void } };
type Listener = () => void;

let current: Toast | null = null;
let seq = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<Listener>();

export function toast(text: string, action?: Toast["action"]) {
  current = { id: ++seq, text, action };
  listeners.forEach((l) => l());
  if (timer) clearTimeout(timer);
  timer = setTimeout(dismissToast, 3500);
}

export function dismissToast() {
  current = null;
  listeners.forEach((l) => l());
}

export const getToast = () => current;
export const getServerToast = () => null;
export function subscribeToast(l: Listener) {
  listeners.add(l);
  return () => listeners.delete(l);
}
