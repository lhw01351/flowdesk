# FlowDesk 변경 요약

최종 갱신: 2026-12-08

상세 일지 대신 **현재 공개 스냅샷 기준** 요약입니다.  
전체 맥락: [WORK_HISTORY.md](WORK_HISTORY.md)

## 2026-12-08 — 일정 메뉴 추가 (네이버 캘린더 가져오기)

- 개인 페이지 > 일정: 월 달력 + 선택일 목록 + 직접 등록·수정·삭제
- 네이버 캘린더에서 내보낸 `.ics` 파일 업로드 → `schedules` 테이블 저장 (UID 로 중복 방지, 바뀐 일정만 수정)
- 네이버 일정은 보기·삭제만 (수정은 네이버에서 → 다시 가져오기). 반복 일정은 첫 회차만 표시
- ICS 파서는 외부 라이브러리 없이 `util/IcsParser` 로 작성, 단위 테스트 추가

## 2026-12-05 — 기존 HTML 화면 파일 삭제

- `static/*.html` 9개와 `js/app-shell.js` · `js/profile-crop.js` 삭제 (모두 React 로 이전됨)
- 예전 주소는 그대로 `/app/...` 로 리다이렉트, `css/*.css` 는 React 가 쓰므로 유지
- 문서·방화벽 안내 스크립트의 접속 주소를 `/flowdesk/app/login` 으로 갱신

## 2026-12-05 — 계정 하드코딩 제거

- 로그인 화면의 「게스트로 둘러보기」(guest / guest 자동 로그인) 버튼 삭제
- 서버 기동 시 admin·hwlee·hani 권한을 01 로, guest 비밀번호를 기본값으로 되돌리던 보정 제거 — 기존 계정의 권한·비밀번호는 회원 관리(DB) 값을 그대로 사용

## 2026-12-05 — 전체 화면 React 전환

- 홈(날씨·리마인드·실시간 채팅·인바디 요약) · 문의 트래커 · 인바디 · 리마인드 · 로그인 로그 · 회원 · 메뉴 · 채팅 첨부를 React 로 이전 (백엔드 MyBatis API 그대로)
- 기존 `*.html` 주소와 `/` 는 같은 기능의 `/app/...` 로 리다이렉트
- 채팅은 `@stomp/stompjs` 로 `/ws-chat/websocket` 직접 연결
- `deploy-wsl.sh` 에 React 빌드 단계 추가 (헬스체크 주소 `/flowdesk/app/login`), 스모크 테스트 주소 갱신

## 2026-12-02 — React 화면 전환 기반

- `frontend/` 추가: Vite + React 18 + React Router (로그인 · 공통 레이아웃 · 메뉴 트리 · 홈)
- `/app/**` 에서 React 화면 제공, 옮기지 않은 메뉴는 기존 HTML 로 연결
- `SpaForwardController`(새로고침 지원) · `AuthFilter` `/app/**` 허용 · CI 에 프론트 빌드 추가

## 2026-11-08 — 운영·보안 문서 · 접근 점검

- 작업 이력 / 서비스 기동 / 보안 점검 MD 추가
- 로그인 실패(`LOGIN_FAIL`) 기록 · IP 레이트 리밋
- 미로그인 스캐너 경로 → 404 (로그인 302 유도 완화)
- 방화벽 스크립트 Private 기본 · 8080 닫기 스크립트

## 2026-11 — 공개 저장소 정리

- 인증은 MySQL `app_users` 전용 (YAML 계정 폴백 제거)
- 시드/DB 비밀번호 → 환경변수 (`FLOWDESK_PASS_*`, `CX_DB_*`)
- 패키지 분리: `web|service` × `system|content`
- 셸 UI: 사이드바 접기, 헤더 압축, 사이드바 로그아웃 · 세션 2h·연장
- 문서·스크립트 슬림화, Git 히스토리 클린 스냅샷

## 핵심 기능 (누적)

- 세션 로그인 · 권한 01/02 · 메뉴 트리 · restricted 관리 API
- 홈(날씨·리마인드·채팅) · 문의 트래커 · 인바디 · 리마인드
- 회원/메뉴 관리 · 접속 로그 · WSL Tomcat + MySQL 배포
