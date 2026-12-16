export class Emitter<T extends Record<string, unknown>> {
  private h = new Map<keyof T, Set<(v: never) => void>>();
  on<K extends keyof T>(k: K, f: (v: T[K]) => void): () => void {
    let s = this.h.get(k); if (!s) this.h.set(k, (s = new Set()));
    s.add(f as (v: never) => void);
    return () => s!.delete(f as (v: never) => void);
  }
  emit<K extends keyof T>(k: K, v: T[K]) { this.h.get(k)?.forEach((f) => (f as (v: T[K]) => void)(v)); }
}
