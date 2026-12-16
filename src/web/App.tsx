import { useCallback, useEffect, useState } from "react";

interface Me {
  user: { id: string; nickname: string; username: string };
}

type View =
  | { kind: "loading" }
  | { kind: "signedOut"; notice?: string }
  | { kind: "signedIn"; me: Me }
  | { kind: "error" };

/** Login always starts from a button the user presses; this is that button's target. */
const LOGIN_PATH = "/auth/login";

export function App() {
  const [view, setView] = useState<View>({ kind: "loading" });

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/me", { credentials: "same-origin" });
      if (res.status === 401) return setView({ kind: "signedOut" });
      if (!res.ok) return setView({ kind: "error" });
      setView({ kind: "signedIn", me: (await res.json()) as Me });
    } catch {
      setView({ kind: "error" });
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function logout() {
    await fetch("/auth/logout", { method: "POST", credentials: "same-origin" }).catch(() => {});
    // Stay on the login-button screen; never send the user to GL automatically.
    setView({ kind: "signedOut", notice: "로그아웃했어요." });
  }

  return (
    <main>
      <h1>MarchOne</h1>
      <section className="card">
        {view.kind === "loading" && <p className="muted">불러오는 중…</p>}
        {view.kind === "error" && (
          <>
            <p className="muted" role="alert">불러오지 못했어요.</p>
            <button onClick={() => void load()}>다시 시도</button>
          </>
        )}
        {view.kind === "signedOut" && (
          <>
            {view.notice && <p className="muted" role="status">{view.notice}</p>}
            <a className="button primary" href={LOGIN_PATH}>GL 계정으로 로그인</a>
          </>
        )}
        {view.kind === "signedIn" && (
          <>
            <p><strong>{view.me.user.nickname || view.me.user.username}</strong> 님으로 로그인했어요.</p>
            <button onClick={() => void logout()}>로그아웃</button>
          </>
        )}
      </section>
    </main>
  );
}
