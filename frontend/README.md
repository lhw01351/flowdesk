# FlowDesk Frontend (React)

FlowDesk 의 화면(프론트엔드)입니다. 기존 정적 HTML 화면(`src/main/resources/static/*.html`)을 **모두 React 로 옮겼습니다.**  
백엔드(Spring REST API + MyBatis)는 그대로 쓰고, 화면만 바꿨습니다. 기존 HTML 주소로 들어오면 서버가 같은 기능의 React 주소로 보내 줍니다.

- 스택: React 18 · React Router 6 · Vite 5 (JavaScript) · Chart.js 4 · @stomp/stompjs 7(채팅)
- 진행 계획: Claude Doc「FlowDesk 구조 분석 & React 전환 학습 계획」 0~10단계

---

## 1. 실행

사전 준비: Node.js 18 이상 (LTS 권장)

```bash
cd frontend
npm install          # 최초 1회 (package.json 의 라이브러리 설치 → node_modules/)
```

### 개발 (화면 수정하면서 바로 확인)

```bash
# 터미널 1: Spring (H2, context path 없음)
mvn -DskipTests spring-boot:run

# 터미널 2: React 개발 서버
cd frontend
npm run dev
```

→ http://localhost:5173/app/  
`/api`, `/ws-chat`, 기존 `*.html` 요청은 Vite 가 8080(Spring)으로 넘겨줍니다(프록시).  
그래서 브라우저 입장에서는 주소가 하나라 **세션 쿠키가 그대로 동작**합니다.

### 빌드 (Spring 에 넣기)

| 명령 | 대상 | 결과 주소 |
|------|------|-----------|
| `npm run build` | Tomcat WAR (`/flowdesk`) | `/flowdesk/app/` |
| `npm run build:local` | 내장 실행 `spring-boot:run` | `/app/` |

결과물은 `src/main/resources/static/app/` 에 생기고, 이어서 `mvn package` 하면 WAR 에 같이 들어갑니다.  
빌드 결과물은 커밋하지 않습니다(`.gitignore`).

---

## 2. 폴더 구조

```
frontend/
├── index.html              # 빈 HTML. React 가 <div id="root"> 안에 화면을 그림
├── vite.config.js          # 개발 서버 프록시 · 빌드 경로 · 경로 별칭(@, @legacy)
└── src/
    ├── main.jsx            # 진입점 (Router · AuthProvider 연결)
    ├── App.jsx             # 주소 → 화면 연결표 (Route)
    ├── config/env.js       # context path · API 주소 계산 (기존 app-shell.js 의 BASE)
    ├── api/client.js       # 공통 fetch (기존 cxApiFetch)
    ├── routes/menuRoutes.js# 메뉴 키 → React 경로 (옮긴 화면만 등록)
    ├── layouts/            # 로그인 후 공통 틀: AppShell · SideNav · UserMenu
    ├── features/           # 업무 단위 폴더 (화면 + 그 화면의 API + 스타일)
    │   ├── auth/           #   로그인 · 세션(AuthContext) · 로그인/메뉴 권한 가드
    │   ├── home/           #   홈: 날씨 · 리마인드 · 실시간 채팅 · 인바디 요약   (home.html)
    │   ├── inquiry/        #   문의 트래커: 등록 · 대시보드 · 전체 목록          (index.html)
    │   ├── inbody/         #   인바디 케어                                       (health.html)
    │   ├── reminder/       #   리마인드                                         (remind.html)
    │   ├── access/         #   로그인 로그                                       (access.html)
    │   ├── users/          #   회원 관리 + 프로필 사진 크롭                      (users.html)
    │   ├── menus/          #   메뉴 관리                                         (menus.html)
    │   └── chatFiles/      #   채팅 첨부                                         (chat-files.html)
    ├── components/         # 두 화면 이상에서 쓰는 부품: Toast · ConfirmDialog · Pager · ChartCanvas …
    ├── hooks/              # 공통 훅: usePeriod(기간) · useOwner(대상 사용자) · useTrackAccess(접속 기록)
    ├── utils/              # 날짜 · 페이징 · 숫자 형식 · localStorage
    ├── pages/              # 업무와 무관한 화면 (404 등)
    └── styles/index.css    # 전역 스타일 (기존 theme.css · app-shell.css 를 그대로 import)
```

**규칙**

- 업무 화면은 `features/<업무>/` 에 모읍니다. 백엔드가 `web/content/InquiryController` 처럼 업무별로 나뉜 것과 같은 생각입니다.
  - `xxxApi.js` : 그 업무의 API 호출만 (`apiFetch` 사용)
  - `XxxPage.jsx` : 화면 (메뉴 하나 = Page 하나)
  - 그 화면에서만 쓰는 부품·스타일도 같은 폴더에
- 두 개 이상 업무에서 쓰게 되면 그때 `components/`(공통 부품)나 `hooks/`(공통 훅)로 올립니다. 미리 만들지 않습니다.
- 디자인은 기존 CSS 클래스(`fd-*`, `app-*`)를 그대로 씁니다. 화면 전용 스타일만 같은 폴더의 `.css` 에 둡니다.
- 코드 스타일: 2칸 들여쓰기, 작은따옴표, 세미콜론, **짧은 한글 주석**(무엇을/왜).

---

## 3. 화면 하나 옮기는 순서 (예: 리마인드)

1. `features/reminder/reminderApi.js` — `/api/reminders` 호출 함수 작성
2. `features/reminder/RemindPage.jsx` — 화면 작성 (기존 `remind.html` 참고)
3. `App.jsx` — `AppShell` 아래에 `<Route path="remind" element={<RemindPage />} />` 추가
4. `routes/menuRoutes.js` — `remind: '/remind'` 추가 → 좌측 메뉴가 React 화면으로 연결됨
5. `npm run dev` 로 확인 → 기존 화면과 기능 비교

---

## 4. 이 기반 코드에서 배우는 React 개념

| 개념 | 한 줄 설명 | 이 프로젝트 예시 |
|------|-----------|------------------|
| 컴포넌트 · JSX | 화면 조각을 함수로 만들고 HTML 비슷한 문법으로 그림 | `LoginPage.jsx` |
| props | 부모가 자식에게 넘기는 값 | `AppShell` → `SideNav menuTree={...}` |
| state (`useState`) | 바뀌면 화면이 다시 그려지는 값 | 로그인 입력값, 메뉴 펼침 |
| 제어 컴포넌트 | input 값을 state 로 관리 | 로그인 아이디/비밀번호 |
| `useEffect` · cleanup | 그린 뒤 할 일(서버 호출, 이벤트 등록)과 정리 | `AuthContext` 세션 확인, `UserMenu` 바깥 클릭 |
| `useRef` | 다시 그려도 유지되는 값 / DOM 참조 | `UserMenu` 영역 |
| Context | 여러 화면이 같은 값을 공유 | `useAuth()` 로 로그인 사용자 |
| 리스트와 `key` | 배열을 `map` 으로 그릴 때 항목 구분값 | `SideNav` 메뉴 |
| 재귀 컴포넌트 | 자기 자신을 다시 그려 트리 표현 | `NavNode` |
| 라우팅 · `Outlet` | 주소에 따라 화면 교체, 공통 틀 안에 끼워 넣기 | `App.jsx`, `RequireAuth`, `AppShell` |

---

## 5. 서버 쪽 연결

| 파일 | 내용 |
|------|------|
| `config/AuthFilter` | `/app/**` 는 로그인 없이 열람 허용 (빈 HTML·JS 뿐, 데이터는 `/api` 가 계속 검사). 미로그인·권한 없음은 `/app/login`·`/app/` 로 |
| `web/system/SpaForwardController` | `/app/remind` 같은 주소로 새로고침해도 `app/index.html` 을 돌려줌 |
| `config/WebConfig` | `/` → `/app/`, 기존 `*.html` 주소 → 같은 기능의 React 주소로 리다이렉트 |
| `scripts/deploy-wsl.sh` | WAR 만들기 전에 `frontend` 에서 `npm ci && npm run build` (Node 18+ 필요, 건너뛰기 `SKIP_FRONTEND=1`) |

**채팅 연결**: 서버는 `/ws-chat` 를 SockJS 로 열어 두었고, SockJS 서버는 `/ws-chat/websocket` 으로 일반 WebSocket 도 받습니다.  
그래서 React 쪽은 SockJS 없이 `@stomp/stompjs` 하나로 연결합니다 (`features/home/useChatSocket.js`).

**기존 HTML 파일**: `static/*.html` · `js/*.js` 는 삭제했습니다. 예전 주소로 들어와도 서버(`WebConfig`)가 React 주소로 보내 줍니다.  
`css/theme.css` · `css/app-shell.css` · `css/profile-crop.css` 는 React 가 그대로 가져다 쓰므로 지우면 안 됩니다.
