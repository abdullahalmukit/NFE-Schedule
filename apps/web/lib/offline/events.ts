/** Tells pages which synced tables changed, so they load them again. */
type Listener = (tables: readonly string[]) => void;
const listeners = new Set<Listener>();

export function emitChange(tables: readonly string[]): void {
  for (const l of listeners) l(tables);
}

export function onChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
