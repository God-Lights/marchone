# GOCHEOK SKY DOME : TOUR (MarchOne)

비공식 팬 프로젝트 — 고척 스카이돔을 걸어서 탐험하는 웹 3D 게임. KBO·키움 히어로즈·서울시설공단과 무관하며 외부 로고/사진/모델은 쓰지 않았습니다(모든 모델은 코드로 생성). 실제 구장과 다를 수 있는 게임용 근사 모델입니다.

- 자유 탐험 / 가상 그라운드 투어 / 좌석 체험 / 포토 모드 / Game Day(프로토타입)
- 1·3인칭, WASD·달리기·점프·계단·충돌(Rapier), 터치(가상 조이스틱)·게임패드, 캐릭터(이름·등번호·유니폼) 저장
- 문서: `docs/REFERENCE.md`(출처) · `docs/STADIUM_SPEC.md`(실측/추정 구분) · `docs/ARCHITECTURE.md` · `docs/PERFORMANCE.md`
- 로그인(GL 계정)은 메뉴의 버튼을 눌러야 시작합니다. 비로그인으로도 플레이할 수 있습니다.

```bash
npm run dev        # 개발 서버
npm run build      # dist/client 정적 빌드
npm test           # 단위 테스트(vitest)
npm run test:e2e   # Playwright (데스크톱 + 모바일 뷰포트)
```
조작: WASD 이동 · Shift 달리기 · Space 점프 · E 상호작용/일어나기 · V 시점 · P 포토 · Esc 일시정지.

---
# MarchOne 서비스 (기존)

GL Account 로그인 서비스.

- Live: https://marchone.officialgl.com
- Stack: Cloudflare Workers (Hono) + Static Assets (React) · D1(기존 데이터베이스 유지용)

## 개발
```bash
npm install
npm run dev          # Vite + Worker
npm test             # GL 검증 로직 단위 테스트
npm run typecheck
```
로컬에서 GL 흐름을 시험하려면 `.dev.vars.example`을 참고해 `GL_ACCOUNT_ORIGIN`·`SERVICE_ORIGIN`을 모의 서버로 바꿔서 쓴다.

## 인증 — GL Account (쿠키 방식)
- GL이 발급한 `gl_session`(Domain=.officialgl.com)을 서버에서 `POST {GL_ACCOUNT_ORIGIN}/api/internal/verify-session`으로 검증한다. Worker 시크릿 `GL_ACCOUNT_KEY`를 쓰고, 결과는 30초 캐시한다.
- 로그인은 사용자가 버튼을 눌러야만 시작한다: `GET /auth/login` → `https://account.officialgl.com/?return=https%3A%2F%2Fmarchone.officialgl.com%2F`. 페이지 열기·401·로그아웃 때는 자동으로 이동하지 않는다.
- `GET /api/me`: GL `user.id`·닉네임·아이디. 비로그인이면 401.
- `POST /auth/logout`: MarchOne에서만 로그아웃한다(GL 로그인 상태는 그대로). `mo_gl_off` 쿠키로 로그인 버튼을 다시 누를 때까지 `gl_session`을 무시한다.
- GL 쿠키는 모든 `*.officialgl.com`에 전송되므로, `/auth/*`의 상태 변경 요청은 우리 Origin에서 온 것만 허용한다.

## 배포 (GitHub Actions)
`main` 푸시 → `.github/workflows/deploy.yml` → 타입체크/테스트/빌드 → D1 마이그레이션 → `wrangler deploy`. 브랜치/PR은 `ci.yml`만 실행.

필요한 GitHub Actions Secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `GL_ACCOUNT_KEY`.
