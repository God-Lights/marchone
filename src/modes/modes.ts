import type { ModeId } from "../core/Game";

export interface ModeInfo { id: ModeId; title: string; blurb: string; status: "ready" | "prototype" }
/** Mode registry. Behaviour lives in core/Game.ts (spawn, scoreboard, ambience) + ui/hud.ts. */
export const MODES: ModeInfo[] = [
  { id: "freeRoam", title: "자유 탐험 (Free Roam)", blurb: "정문 광장에서 시작해 경기장 안팎을 자유롭게 돌아다닙니다.", status: "ready" },
  { id: "groundTour", title: "가상 그라운드 투어", blurb: "홈 플레이트에서 시작합니다. 외야 펜스와 더그아웃까지 둘러보세요.", status: "ready" },
  { id: "seatView", title: "좌석 체험 (Seat View)", blurb: "구역/열/번호를 골라 해당 좌석에 앉아 시야를 확인합니다.", status: "ready" },
  { id: "gameDay", title: "Game Day (프로토타입)", blurb: "전광판 점수 진행과 함성 연출만 포함한 후속 개발 모드입니다. NPC·선수는 미구현.", status: "prototype" },
];
// Photo Mode is an overlay available in every mode (P key / HUD button): see Game.togglePhoto().
