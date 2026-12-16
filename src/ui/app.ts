import "./ui.css";
import { ICON } from "./icons";
import { CAP_COLORS, DEFAULT_PROFILE, HAIR_COLORS, SKIN_TONES, loadProfile, loadSettings, sanitizeProfile, saveProfile, saveSettings, type Profile, type Settings } from "../core/storage";
import { buildSeatTable, type SeatTable } from "../stadium/seating/layout";
import { MODES } from "../modes/modes";
import type { Game, ModeId } from "../core/Game";
import { SeatIndex } from "../interactions/seatIndex";

type Screen = "main" | "enter" | "seats" | "character" | "settings" | "credits" | "pause" | "loading" | "none";
type Auth = { s: "loading" } | { s: "out"; notice?: string } | { s: "in"; nickname: string } | { s: "error" };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function mountApp(root: HTMLElement): () => void {
  root.innerHTML = `<div class="app"><div class="game-host" data-testid="game-host"></div><div class="screens"></div></div>`;
  const host = root.querySelector<HTMLElement>(".game-host")!;
  const screens = root.querySelector<HTMLElement>(".screens")!;
  let game: Game | null = null;
  let gamePromise: Promise<Game> | null = null;
  let screen: Screen = "main";
  let back: Screen = "main";
  let auth: Auth = { s: "loading" };
  let settings: Settings = loadSettings();
  let profile: Profile = loadProfile();
  let seats: SeatTable | null = null;
  let seatPick = { section: 0, row: 1, num: 1 };
  let loadFrac = 0, loadLabel = "";
  let disposed = false;

  // ---------------- auth (GL Account, button-initiated; never auto-redirects) ----------------
  async function loadAuth() {
    try {
      const res = await fetch("/api/me", { credentials: "same-origin" });
      if (res.status === 401) auth = { s: "out" };
      else if (!res.ok) auth = { s: "error" };
      else {
        const me = (await res.json()) as { user: { nickname: string; username: string } };
        auth = { s: "in", nickname: me.user.nickname || me.user.username };
        if (profile.name === DEFAULT_PROFILE.name && localStorage.getItem("gocheok.profile.v1") === null) {
          profile = sanitizeProfile({ ...profile, name: auth.nickname.toUpperCase() }); saveProfile(profile);
        }
      }
    } catch { auth = { s: "error" }; }
    if (screen === "main") render();
  }
  async function logout() {
    await fetch("/auth/logout", { method: "POST", credentials: "same-origin" }).catch(() => {});
    auth = { s: "out", notice: "로그아웃했어요." };
    render();
  }

  // ---------------- game lifecycle ----------------
  function ensureGame(): Promise<Game> {
    if (game) return Promise.resolve(game);
    return (gamePromise ??= (async () => {
      show("loading");
      const { Game } = await import("../core/Game");
      const g = await Game.create(host, (p, l) => { loadFrac = p; loadLabel = l; updateLoading(); });
      if (disposed) { g.dispose(); throw new Error("disposed"); }
      g.events.on("pause", () => { show("pause"); });
      game = g;
      return g;
    })().catch((e) => { gamePromise = null; show("main"); toastErr(e); throw e; }));
  }
  async function enter(mode: ModeId, seat?: number) {
    const g = await ensureGame();
    g.updateSettings(settings); g.updateProfile(profile);
    show("none");
    g.start(mode, seat);
  }
  function toastErr(e: unknown) { console.error(e); alert("경기장을 불러오지 못했어요. WebGL2 지원 브라우저인지 확인해 주세요."); }
  function updateLoading() {
    const bar = screens.querySelector<HTMLElement>(".bar > i"), lab = screens.querySelector<HTMLElement>(".load-label");
    if (bar) bar.style.width = `${Math.round(loadFrac * 100)}%`;
    if (lab) lab.textContent = loadLabel;
  }

  // ---------------- rendering ----------------
  function show(s: Screen) { if (s !== screen && s !== "none" && screen !== "loading" && screen !== "none") back = screen; screen = s; render(); }
  const nav = (s: Screen, from: Screen) => { back = from; screen = s; render(); };

  function render() {
    screens.className = `screens${screen === "none" ? " off" : ""}`;
    const inGame = !!game && !game.paused ? true : !!game;
    const bk = back;
    let h = "";
    switch (screen) {
      case "main": {
        const login =
          auth.s === "loading" ? `<span class="muted">계정 확인 중…</span>` :
          auth.s === "in" ? `<span class="who">${ICON.user}<b>${esc(auth.nickname)}</b> 님</span><button class="btn small ghost" data-act="logout">로그아웃</button>` :
          auth.s === "error" ? `<span class="muted">계정 상태를 불러오지 못했어요.</span><button class="btn small ghost" data-act="retry-auth">다시 시도</button>` :
          `${auth.notice ? `<span class="muted" role="status">${esc(auth.notice)}</span>` : ""}<a class="btn small" href="/auth/login" data-testid="gl-login">${ICON.login}<span>GL 계정으로 로그인</span></a>`;
        h = `<div class="panel main">
          <div class="topbar">${login}</div>
          <div class="hero"><div class="eyebrow">UNOFFICIAL FAN PROJECT</div><h1>GOCHEOK SKY DOME <small>: TOUR</small></h1><p>고척 스카이돔을 걸어서 탐험하는 3D 웹 게임</p></div>
          <div class="menu">
            <button class="btn big" data-act="enter" data-testid="menu-enter">${ICON.play}<span>경기장 입장</span></button>
            <button class="btn big" data-act="seats" data-testid="menu-seats">${ICON.seat}<span>좌석 체험</span></button>
            <button class="btn big" data-act="character" data-testid="menu-character">${ICON.user}<span>캐릭터 설정</span></button>
            <button class="btn big" data-act="settings" data-testid="menu-settings">${ICON.gear}<span>환경 설정</span></button>
            <button class="btn big ghost" data-act="credits" data-testid="menu-credits">${ICON.info}<span>제작 정보</span></button>
          </div>
          <div class="fine">비공식 팬 프로젝트이며 KBO · 키움 히어로즈 · 서울시설공단과 무관합니다. 실제 구장과 다를 수 있는 게임용 근사 모델입니다.</div></div>`;
        break;
      }
      case "enter":
        h = `<div class="panel"><button class="btn ghost small back" data-act="back">${ICON.back}<span>뒤로</span></button><h2>경기장 입장</h2><div class="cards">${MODES.filter((m) => m.id !== "seatView").map((m) => `
          <button class="card" data-mode="${m.id}" data-testid="mode-${m.id}"><b>${m.title}</b><span>${m.blurb}</span>${m.status === "prototype" ? `<em>프로토타입</em>` : ""}</button>`).join("")}</div>
          <div class="fine">포토 모드는 플레이 중 P 키 또는 HUD 버튼으로 켤 수 있어요.</div></div>`;
        break;
      case "seats": {
        seats ??= buildSeatTable();
        const secs = seats.sections;
        const cur = secs[seatPick.section]!;
        const rowMax = new Map<number, number>();
        for (let i = cur.first; i < cur.first + cur.count; i++) rowMax.set(seats.row[i]!, Math.max(rowMax.get(seats.row[i]!) ?? 0, seats.num[i]!));
        const rows = [...rowMax.keys()].sort((a, b) => a - b);
        if (!rowMax.has(seatPick.row)) seatPick.row = rows[0]!;
        const maxNum = rowMax.get(seatPick.row) ?? 1;
        seatPick.num = Math.min(Math.max(1, seatPick.num), maxNum);
        h = `<div class="panel"><button class="btn ghost small back" data-act="back">${ICON.back}<span>뒤로</span></button><h2>좌석 체험</h2>
          <p class="muted">좌석을 선택하면 그 자리에 앉은 상태로 시작합니다. 시야는 실측이 아닌 게임용 근사입니다. 총 ${seats.count.toLocaleString()}석.</p>
          <div class="form">
            <label>구역<select data-f="section" data-testid="seat-section">${["T1", "T2", "T3", "T4"].map((t) => `<optgroup label="${t.replace("T", "")}층">${secs.filter((s) => s.tier === t).map((s) => `<option value="${s.index}" ${s.index === seatPick.section ? "selected" : ""}>${s.label} · ${s.name} (${s.side > 0 ? "3루/좌" : "1루/우"})</option>`).join("")}</optgroup>`).join("")}</select></label>
            <label>열<select data-f="row" data-testid="seat-row">${rows.map((r) => `<option ${r === seatPick.row ? "selected" : ""}>${r}</option>`).join("")}</select></label>
            <label>번호 (1~${maxNum})<input type="number" min="1" max="${maxNum}" value="${seatPick.num}" data-f="num" data-testid="seat-num" /></label>
          </div>
          <button class="btn big" data-act="sit" data-testid="seat-go">${ICON.seat}<span>이 좌석에 앉기</span></button></div>`;
        break;
      }
      case "character": h = characterHtml(bk); break;
      case "settings": h = settingsHtml(bk); break;
      case "credits": h = creditsHtml(); break;
      case "pause":
        h = `<div class="panel pause"><h2>일시정지</h2><div class="menu">
          <button class="btn big" data-act="resume" data-testid="pause-resume">${ICON.play}<span>계속하기</span></button>
          <button class="btn big" data-act="character">${ICON.user}<span>캐릭터 설정</span></button>
          <button class="btn big" data-act="settings">${ICON.gear}<span>환경 설정</span></button>
          <button class="btn big ghost" data-act="tomain">${ICON.stadium}<span>메인 메뉴</span></button></div>
          <div class="fine">WASD 이동 · Shift 달리기 · Space 점프 · E 상호작용 · V 시점 · P 포토 · Esc 일시정지</div></div>`;
        break;
      case "loading":
        h = `<div class="panel loading"><h2>경기장을 짓는 중…</h2><div class="bar"><i style="width:${Math.round(loadFrac * 100)}%"></i></div><div class="load-label">${esc(loadLabel)}</div></div>`;
        break;
      case "none": h = ""; break;
    }
    screens.innerHTML = h;
    void inGame;
    bind();
  }

  function characterHtml(bk: Screen) {
    const sw = (arr: readonly string[], key: string, cur: number) => `<div class="swatches" data-sw="${key}">${arr.map((c, i) => `<button type="button" class="sw${i === cur ? " on" : ""}" data-i="${i}" style="background:${c}" aria-label="${key} ${i + 1}"></button>`).join("")}</div>`;
    return `<div class="panel wide"><button class="btn ghost small back" data-act="back">${ICON.back}<span>뒤로</span></button><h2>캐릭터 설정</h2>
      <div class="split"><div class="preview" data-testid="char-preview">${previewSvg(profile)}</div>
      <div class="form">
        <label>선수 이름 (최대 12자)<input type="text" maxlength="12" value="${esc(profile.name)}" data-p="name" data-testid="char-name" autocomplete="off" /></label>
        <label>등번호 (0~99)<input type="number" min="0" max="99" value="${profile.number}" data-p="number" data-testid="char-number" /></label>
        <div class="seg" role="group" aria-label="유니폼"><button class="${profile.uniform === "home" ? "on" : ""}" data-u="home" data-testid="uni-home">홈 유니폼</button><button class="${profile.uniform === "away" ? "on" : ""}" data-u="away" data-testid="uni-away">원정 유니폼</button></div>
        <label class="check"><input type="checkbox" ${profile.cap ? "checked" : ""} data-p="cap" /> 모자 착용</label>
        <div class="row"><span>모자 색</span>${sw(CAP_COLORS, "capColor", profile.capColor)}</div>
        <div class="row"><span>피부</span>${sw(SKIN_TONES, "skin", profile.skin)}</div>
        <div class="row"><span>머리</span>${sw(HAIR_COLORS, "hair", profile.hair)}</div>
        <label>키 <input type="range" min="0.9" max="1.1" step="0.01" value="${profile.height}" data-p="height" /></label>
        <label>체형 <input type="range" min="0.9" max="1.15" step="0.01" value="${profile.build}" data-p="build" /></label>
      </div></div>${bk === "pause" ? "" : ""}<div class="fine">변경 내용은 즉시 저장됩니다 (이 브라우저의 localStorage).</div></div>`;
  }
  function previewSvg(p: Profile) {
    const jersey = p.uniform === "home" ? "#f4f1ea" : "#5a0f2a", trim = p.uniform === "home" ? "#6d1230" : "#e9d2da", pants = p.uniform === "home" ? "#ece8e0" : "#4a4a52";
    const cap = CAP_COLORS[p.capColor] ?? CAP_COLORS[0], skin = SKIN_TONES[p.skin] ?? SKIN_TONES[1], hair = HAIR_COLORS[p.hair] ?? HAIR_COLORS[0];
    return `<svg viewBox="0 0 200 300" role="img" aria-label="캐릭터 미리보기">
      <rect x="62" y="170" width="30" height="100" rx="8" fill="${pants}"/><rect x="108" y="170" width="30" height="100" rx="8" fill="${pants}"/>
      <rect x="58" y="262" width="38" height="14" rx="6" fill="#1b1b22"/><rect x="104" y="262" width="38" height="14" rx="6" fill="#1b1b22"/>
      <rect x="55" y="88" width="90" height="100" rx="14" fill="${jersey}" stroke="${trim}" stroke-width="3"/>
      <rect x="30" y="92" width="24" height="70" rx="10" fill="${jersey}" stroke="${trim}" stroke-width="2"/><rect x="146" y="92" width="24" height="70" rx="10" fill="${jersey}" stroke="${trim}" stroke-width="2"/>
      <rect x="30" y="158" width="24" height="26" rx="8" fill="${skin}"/><rect x="146" y="158" width="24" height="26" rx="8" fill="${skin}"/>
      <text x="100" y="116" text-anchor="middle" font-size="${p.name.length > 7 ? 11 : 14}" font-weight="700" fill="${trim}" font-family="sans-serif">${esc(p.name.toUpperCase())}</text>
      <text x="100" y="170" text-anchor="middle" font-size="46" font-weight="800" fill="${trim}" font-family="sans-serif" data-testid="svg-number">${p.number}</text>
      <circle cx="100" cy="58" r="30" fill="${skin}"/><path d="M70 54 a30 30 0 0 1 60 0 z" fill="${p.cap ? cap : hair}"/>
      ${p.cap ? `<path d="M96 52 h50 a4 4 0 0 1 0 8 h-50z" fill="${cap}"/>` : ""}</svg>`;
  }
  function settingsHtml(_bk: Screen) {
    const s = settings;
    return `<div class="panel wide"><button class="btn ghost small back" data-act="back">${ICON.back}<span>뒤로</span></button><h2>환경 설정</h2><div class="form two">
      <label>그래픽 품질<select data-s="quality" data-testid="set-quality">${(["auto", "low", "medium", "high", "ultra"] as const).map((q) => `<option value="${q}" ${s.quality === q ? "selected" : ""}>${{ auto: "Auto (동적 해상도)", low: "Low", medium: "Medium", high: "High", ultra: "Ultra" }[q]}</option>`).join("")}</select></label>
      <label>시야각 FOV <b>${s.fov}</b><input type="range" min="50" max="100" value="${s.fov}" data-s="fov" /></label>
      <label>마우스/터치 감도 <b>${s.sensitivity.toFixed(1)}</b><input type="range" min="0.2" max="3" step="0.1" value="${s.sensitivity}" data-s="sensitivity" /></label>
      <label>볼륨 <b>${Math.round(s.volume * 100)}%</b><input type="range" min="0" max="1" step="0.05" value="${s.volume}" data-s="volume" /></label>
      <label>기본 시점<select data-s="cameraMode" data-testid="set-view"><option value="first" ${s.cameraMode === "first" ? "selected" : ""}>1인칭</option><option value="third" ${s.cameraMode === "third" ? "selected" : ""}>3인칭</option></select></label>
      <label>터치 조작<select data-s="touch"><option value="auto" ${s.touch === "auto" ? "selected" : ""}>자동</option><option value="on" ${s.touch === "on" ? "selected" : ""}>항상 표시</option><option value="off" ${s.touch === "off" ? "selected" : ""}>숨김</option></select></label>
      <label class="check"><input type="checkbox" data-s="showFps" ${s.showFps ? "checked" : ""} data-testid="set-fps" /> FPS 표시</label>
      <label class="check"><input type="checkbox" data-s="minimap" ${s.minimap ? "checked" : ""} /> 미니맵 표시</label>
      <label class="check"><input type="checkbox" data-s="invertY" ${s.invertY ? "checked" : ""} /> 상하 반전</label>
      <label class="check"><input type="checkbox" data-s="pointerLock" ${s.pointerLock ? "checked" : ""} /> 마우스 포인터 잠금 (끄면 드래그로 시점 이동)</label>
      </div><div class="fine">설정은 자동 저장됩니다.</div></div>`;
  }
  function creditsHtml() {
    return `<div class="panel wide credits"><button class="btn ghost small back" data-act="back">${ICON.back}<span>뒤로</span></button><h2>제작 정보</h2>
      <p><b>GOCHEOK SKY DOME : TOUR</b> — 비공식 팬 프로젝트. KBO, 키움 히어로즈, 서울시설공단과 제휴·후원 관계가 없으며 공식 게임이 아닙니다. 구단/리그 로고와 사진은 사용하지 않았고 모든 모델·텍스처는 코드로 생성했습니다.</p>
      <p>치수 출처: 서울시 및 서울시설공단 공개 자료(좌우 99m · 중앙 122m · 펜스 4m · 지붕 높이 67.59m · 관람석 16,601석), 공개 백과 자료. 지붕 평면 반경, 층별 단면, 좌석 배치와 번호는 <b>게임용 추정</b>입니다. 실측 시야를 보장하지 않습니다.</p>
      <p>기술: TypeScript · Vite · Three.js · Rapier · Cloudflare Workers. 로그인은 GL 계정(버튼을 눌러야 시작).</p>
      <p class="muted">자세한 출처와 추정 구분은 저장소의 docs/STADIUM_SPEC.md 를 참고하세요.</p></div>`;
  }

  // ---------------- events ----------------
  function bind() {
    screens.querySelectorAll<HTMLElement>("[data-act]").forEach((el) => el.addEventListener("click", () => act(el.dataset.act!)));
    screens.querySelectorAll<HTMLElement>("[data-mode]").forEach((el) => el.addEventListener("click", () => void enter(el.dataset.mode as ModeId)));
    // seats
    screens.querySelectorAll<HTMLInputElement>("[data-f]").forEach((el) => el.addEventListener("change", () => {
      const f = el.dataset.f!;
      if (f === "section") { seatPick = { section: Number(el.value), row: 1, num: 1 }; render(); }
      else if (f === "row") { seatPick.row = Number(el.value); render(); }
      else seatPick.num = Number(el.value); // no re-render: it would swallow the click that caused the blur
    }));
    // character
    const upd = (patch: Partial<Profile>, rerender = false) => {
      profile = sanitizeProfile({ ...profile, ...patch }); saveProfile(profile); game?.updateProfile(profile);
      const pv = screens.querySelector(".preview"); if (pv && !rerender) pv.innerHTML = previewSvg(profile);
      if (rerender) render();
    };
    screens.querySelectorAll<HTMLInputElement>("[data-p]").forEach((el) => el.addEventListener("input", () => {
      const k = el.dataset.p!;
      if (el.type === "checkbox") upd({ cap: el.checked });
      else if (el.type === "number" || el.type === "range") { if (el.value !== "") upd({ [k]: Number(el.value) } as Partial<Profile>); }
      else upd({ name: el.value });
    }));
    screens.querySelectorAll<HTMLElement>("[data-u]").forEach((el) => el.addEventListener("click", () => upd({ uniform: el.dataset.u as Profile["uniform"] }, true)));
    screens.querySelectorAll<HTMLElement>("[data-sw]").forEach((box) => box.querySelectorAll<HTMLElement>(".sw").forEach((b) => b.addEventListener("click", () => upd({ [box.dataset.sw!]: Number(b.dataset.i) } as Partial<Profile>, true))));
    // settings
    screens.querySelectorAll<HTMLInputElement>("[data-s]").forEach((el) => el.addEventListener("input", () => {
      const k = el.dataset.s as keyof Settings;
      const v: unknown = (el as HTMLInputElement).type === "checkbox" ? (el as HTMLInputElement).checked : (el as HTMLInputElement).type === "range" ? Number(el.value) : el.value;
      settings = { ...settings, [k]: v } as Settings; saveSettings(settings); game?.updateSettings(settings);
      if ((el as HTMLInputElement).type === "range") { const b = el.parentElement?.querySelector("b"); if (b) b.textContent = k === "volume" ? `${Math.round(Number(v) * 100)}%` : k === "sensitivity" ? Number(v).toFixed(1) : String(v); }
    }));
  }
  function act(a: string) {
    switch (a) {
      case "enter": return nav("enter", "main");
      case "seats": return nav("seats", "main");
      case "character": return nav("character", screen);
      case "settings": return nav("settings", screen);
      case "credits": return nav("credits", "main");
      case "back": screen = back === screen ? "main" : back; if (!["main", "pause"].includes(screen)) screen = "main"; return render();
      case "sit": {
        seats ??= buildSeatTable();
        const idx = new SeatIndex(seats).find(seatPick.section, seatPick.row, seatPick.num);
        return void enter("seatView", idx);
      }
      case "resume": show("none"); game?.resume(); return;
      case "tomain": game?.pause(); screen = "main"; back = "main"; return render();
      case "logout": return void logout();
      case "retry-auth": auth = { s: "loading" }; render(); return void loadAuth();
    }
  }

  render();
  void loadAuth();
  return () => { disposed = true; game?.dispose(); root.innerHTML = ""; };
}
