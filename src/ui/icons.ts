const S = (p: string, s = 22) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
export const ICON = {
  pause: S('<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>'),
  camera: S('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'),
  person: S('<circle cx="12" cy="8" r="3.2"/><path d="M5 20c1-4 4-6 7-6s6 2 7 6"/>'),
  seat: S('<path d="M7 4v9h10M7 13v5M17 13v5M5 18h14"/>'),
  stand: S('<path d="M12 4v13M6 11l6-7 6 7M5 20h14"/>'),
  login: S('<path d="M10 17l5-5-5-5M15 12H4M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5"/>'),
  close: S('<path d="M6 6l12 12M18 6L6 18"/>'),
  play: S('<path d="M7 4l13 8-13 8z"/>'),
  field: S('<path d="M12 3l9 9-9 9-9-9z"/><circle cx="12" cy="12" r="2"/>'),
  user: S('<circle cx="12" cy="8" r="3.5"/><path d="M5 20c1-4 4-6 7-6s6 2 7 6"/>'),
  gear: S('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>'),
  info: S('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>'),
  stadium: S('<ellipse cx="12" cy="8" rx="9" ry="4"/><path d="M3 8v8c0 2.2 4 4 9 4s9-1.8 9-4V8"/>'),
  back: S('<path d="M15 5l-7 7 7 7"/>'),
  download: S('<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>'),
};
