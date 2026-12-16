# MarchOne

GL Account 로그인만 있는 최소 서비스.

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
