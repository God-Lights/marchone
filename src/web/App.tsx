import { useEffect, useRef } from "react";

/**
 * React is only the bootstrap shell: the game UI (menu, GL login button, HUD) lives in src/ui
 * and the 3D game is loaded lazily from there.
 */
export function App() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let dispose: (() => void) | undefined;
    let cancelled = false;
    void import("../ui/app").then((m) => {
      if (cancelled || !ref.current) return;
      dispose = m.mountApp(ref.current);
    });
    return () => { cancelled = true; dispose?.(); };
  }, []);
  return <div ref={ref} style={{ height: "100%" }} />;
}
