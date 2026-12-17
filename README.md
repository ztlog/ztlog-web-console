# ZTLog Admin

ZTLog 블로그 관리자 대시보드 프론트엔드입니다. 데이터는 모두 별도 Spring 백엔드(`ztlog-server-release`의 `ztlog-admin` 모듈)의 `/admin/api/v1/*` API에서 가져옵니다.

## 기술 스택

- **Next.js 16** (App Router, `standalone` 출력)
- **React 19**, **TypeScript**
- **Tailwind CSS 4**
- **TipTap** 에디터 (`tiptap-markdown`으로 본문을 마크다운으로 저장)
- **ESLint 9** (`eslint-config-next`, flat config)

## 시작하기

```bash
npm install
npm run dev      # http://localhost:3000
```

개발 서버는 `/admin/api/v1/*` 요청을 백엔드로 프록시합니다(`next.config.js`의 rewrites). 백엔드 주소를 바꾸려면 프로젝트 루트에 `.env.local`을 만듭니다.

```env
# 백엔드 origin. 기본값 http://localhost:8089
NEXT_PUBLIC_API_TARGET=http://localhost:8089
# 브라우저에서 API를 호출할 기본 경로. 기본값 /admin/api
NEXT_PUBLIC_API_BASE_URL=/admin/api
```

| 명령 | 설명 |
|------|------|
| `npm run dev` | 개발 서버 |
| `npm run build` | 프로덕션 빌드 |
| `npm run start` | 빌드 결과 실행 |
| `npm run lint` | ESLint (`eslint .`) |

테스트 스위트는 없습니다. 변경 후에는 `npx tsc --noEmit`과 `npm run build`로 확인합니다. `npm run lint`도 함께 확인합니다.

## 화면

| 경로 | 화면 |
|------|------|
| `/login` | 로그인 |
| `/signup` | 관리자 계정 가입 신청 (승인 전에는 로그인 불가) |
| `/admin` | 대시보드 |
| `/admin/contents` | 게시물 목록·검색·삭제 (`?cate=`·`?tag=`로 카테고리·태그 필터) |
| `/admin/contents/new` | 새 글 작성 (`?draft=번호`로 서버 초안 이어 쓰기) |
| `/admin/contents/[id]` | 게시물 수정 (`?draft=번호`로 수정 초안 불러오기) |
| `/admin/contents/drafts` | 임시저장 글 목록 (새 글 / 발행글 수정 탭) |
| `/admin/contents/trash` | 휴지통 (삭제된 게시물 복구·완전 삭제) |
| `/admin/categories` | 카테고리 트리 관리 |
| `/admin/tags` | 태그 관리 |
| `/admin/stats` | 조회수·댓글 통계 및 통계 작업 실행 |
| `/admin/profile` | 내 정보 |
| `/admin/settings` | 비밀번호 변경, 가입 승인·거절(ADMIN 계정만), 사용자 관리(권한 변경), 로그아웃, 회원 탈퇴 |

`/admin` 아래는 `app/admin/layout.tsx`가 인증을 확인하고, 로그인하지 않았으면 `/login`으로 보냅니다. 헤더에는 알림 패널이 있습니다(아래 "알림").

## 프로젝트 구조

```
app/
├── layout.tsx                 # Root layout (AuthProvider)
├── page.tsx                   # /admin으로 이동
├── login/page.tsx
├── signup/page.tsx
└── admin/
    ├── layout.tsx             # 인증 가드 + Sidebar + Header
    ├── page.tsx               # 대시보드
    ├── contents/
    │   ├── page.tsx           # 게시물 목록
    │   ├── new/page.tsx       # 작성
    │   ├── [id]/page.tsx      # 수정
    │   ├── drafts/page.tsx    # 임시저장 글 목록
    │   └── trash/page.tsx     # 휴지통
    ├── categories/page.tsx
    ├── tags/page.tsx
    ├── stats/page.tsx
    ├── profile/page.tsx
    └── settings/page.tsx

src/
├── components/                # Header(알림 패널), Sidebar, TipTapEditor, PostSettingsDrawer,
│                              # ThumbnailField, UserAvatar, DraftRestoreBanner, ConfirmModal, Pagination 등
├── lib/
│   ├── api/                   # 리소스별 API 모듈 (아래 표)
│   ├── contexts/AuthContext.tsx
│   ├── hooks/                 # useCategoryList, useDraftAutosave
│   └── utils/                 # category(트리 평탄화), text(마크다운 → 평문)
└── app.css                    # Tailwind + 테마 CSS 변수
```

## API 연동

모든 요청은 `src/lib/api/client.ts`의 `api.get/post/put/patch/delete`를 거칩니다. 경로는 `/admin/api` 기준입니다.

| 모듈 | 기능 | 메서드 | 엔드포인트 |
|------|------|--------|-----------|
| `auth.ts` | 로그인 / 로그아웃 | POST | `/v1/user/login`, `/v1/user/logout` |
| | 가입 신청 | POST | `/v1/user/signup` |
| | 내 정보 | GET | `/v1/user/info` |
| | 승인 대기 사용자 목록 | GET | `/v1/user/pending` |
| | 가입 승인 / 거절 | PATCH / DELETE | `/v1/user/{userNo}/approve`, `/v1/user/{userNo}/reject` |
| | 승인된 사용자 목록 | GET | `/v1/user/list` |
| | 권한 변경 | PATCH | `/v1/user/{userNo}/grant` |
| | 비밀번호 변경 | PATCH | `/v1/user/password` |
| | 회원 탈퇴 | DELETE | `/v1/user/withdraw` |
| `dashboard.ts` | 대시보드 | GET | `/v1/main` |
| `contents.ts` | 목록 / 검색 (`cateNo`·`tagNo` 필터) | GET | `/v1/contents`, `/v1/contents/search` |
| | 상세 | GET | `/v1/contents/{ctntNo}` |
| | 작성 / 수정 | POST / PUT | `/v1/contents` |
| | 삭제 (소프트 삭제) | DELETE | `/v1/contents/{ctntNo}` |
| | 휴지통 목록 | GET | `/v1/contents?deleted=true` |
| | 복구 (`?cateNo=`) | PATCH | `/v1/contents/{ctntNo}/restore` |
| | 완전 삭제 | DELETE | `/v1/contents/{ctntNo}/permanent` |
| `drafts.ts` | 초안 목록 (`type=NEW\|EDIT`) | GET | `/v1/contents/drafts` |
| | 초안 상세 | GET | `/v1/contents/drafts/{draftNo}` |
| | 초안 생성 / 수정 | POST / PUT | `/v1/contents/drafts` |
| | 초안 삭제 | DELETE | `/v1/contents/drafts/{draftNo}` |
| | 초안 발행 | POST | `/v1/contents/drafts/{draftNo}/publish` |
| `categories.ts` | 트리 조회 / 생성 / 수정 | GET / POST / PUT | `/v1/categories` |
| | 삭제 | DELETE | `/v1/categories/{cateNo}` |
| `tags.ts` | 목록 / 상세 | GET | `/v1/tags`, `/v1/tags/{tagNo}` |
| | 생성 / 수정 | POST / PUT | `/v1/tags` |
| | 삭제 | DELETE | `/v1/tags/{tagNo}` |
| `stats.ts` | 조회수 순위 / 일별 증가 / 현재 댓글 수 | GET | `/v1/stats/views/ranking`, `/v1/stats/daily-growth`, `/v1/stats/comments/current` |
| | 통계 작업 실행 | POST | `/v1/stats/views/total`, `/v1/stats/views/raw`, `/v1/stats/daily`, `/v1/stats/comments/sync` |
| `noti.ts` | 알림 목록 | GET | `/v1/noti` |
| | 알림 읽음 / 전체 읽음 | PATCH | `/v1/noti/{notiNo}/read`, `/v1/noti/read` |
| `files.ts` | 이미지 업로드 (에디터 이미지, 썸네일) | POST | `/v1/file/upload` |

백엔드에 있지만 아직 쓰지 않는 API: `GET /v1/categories/{cateNo}`.

## 인증

- 로그인하면 `accessToken`과 `refreshToken`을 `localStorage`에 저장하고, 요청마다 `Authorization: Bearer <accessToken>`과 `Refresh: <refreshToken>` 헤더를 보냅니다. 세션 쿠키(`ZTLOG_SESSION_ID`)도 함께 보냅니다(`credentials: include`).
- 액세스 토큰이 만료되면 백엔드가 같은 요청 안에서 토큰을 재발급해 응답 헤더로 내려주고, 클라이언트가 이를 저장합니다.
- 재발급까지 실패해 401이 오면 `auth:expired` 이벤트로 토큰을 지우고 `/login`으로 보냅니다.
- 비밀번호를 바꾸면 서버가 기존 리프레시 토큰을 무효화하므로, 설정 화면에서 다시 로그인하도록 안내합니다.

## 게시물 임시저장

두 가지가 함께 동작합니다.

- **서버 초안:** 작성·수정 화면의 "임시저장" 버튼으로 저장합니다. 초안 목록(`/admin/contents/drafts`)에서 이어 쓰거나 삭제할 수 있습니다. 서버 초안이 있는 상태에서 발행하면 초안을 현재 내용으로 갱신한 뒤 발행 API를 호출하고, 백엔드가 초안을 지웁니다. 수정 초안은 게시물당 하나만 만들 수 있습니다.
- **브라우저 자동 저장:** 입력이 3초 멈추면 `localStorage`에 저장해, 세션 만료나 탭 닫힘에 대비합니다(`useDraftAutosave`).

## 휴지통

- 게시물 목록에서 삭제하면 휴지통으로 이동하고, 휴지통 화면에서 복구하거나 완전 삭제할 수 있습니다.
- 원래 카테고리가 삭제된 글은 복구할 때 카테고리를 골라 다시 요청합니다.
- 삭제한 지 30일이 지난 글은 자동으로 완전 삭제됩니다. 삭제 확인 창과 휴지통 화면에 안내합니다.

## 알림

- 헤더 알림 패널에서 알림 목록과 안 읽은 수를 보여줍니다. 로그인 후 조회하고, 탭이 보이는 동안 60초마다 다시 불러오며, 패널을 열 때도 갱신합니다.
- 알림을 클릭하면 읽음 처리한 뒤 알림의 링크로 이동하고, "모두 읽음"으로 전체를 읽음 처리할 수 있습니다.

## 배포

배포는 수동입니다. `main`에 머지해도 자동으로 배포되지 않고, GitHub Actions의 "Deploy to PRD" → "Run workflow"에서 `main` 브랜치를 골라 실행합니다(터미널: `gh workflow run "Deploy to PRD" --ref main`). workflow(`.github/workflows/deploy.yml`)는 Docker 이미지를 빌드해 Docker Hub에 올리고 EC2에 배포하며, `main`이 아닌 브랜치로 실행하면 건너뜁니다. 컨테이너는 3001 포트로 실행됩니다(`docker-compose.yml`).

작업 브랜치는 PR로 `develop`에 머지한 뒤 `main`으로 올립니다. 백엔드 API에 의존하는 변경은 백엔드를 먼저 배포한 다음 프론트를 배포합니다.
