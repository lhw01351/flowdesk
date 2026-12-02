# FlowDesk 변경 요약

최종 갱신: 2026-12-02

상세 일지 대신 **현재 공개 스냅샷 기준** 요약입니다.  
전체 맥락: [WORK_HISTORY.md](WORK_HISTORY.md)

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
