# Detail Pages Workspace

제품 상세페이지 + 데스크탑 앱용 백엔드 API (Cloudflare Pages Functions).
iOS 펌웨어는 **Apple CDN 에서 사용자 PC 가 직접** 다운로드 → 인프라 비용 거의 0.

---

## 구조

```
.
├─ CLAUDE.md                          # Claude Code 작업 지침
├─ products/                          # Cloudflare Pages 빌드 출력 디렉터리
│  ├─ index.html                      # 랜딩 페이지 (제품 목록)
│  ├─ _headers                        # 보안/CORS 헤더
│  ├─ <slug>/                         # 제품별 상세페이지
│  │  ├─ index.html
│  │  └─ assets/{prompts,generated}/
│  └─ functions/                      # Pages Functions (서버리스 API)
│     ├─ firmware/[identifier].js     # GET /firmware/{id} → Apple IPSW 목록
│     ├─ license/verify.js            # POST /license/verify
│     └─ health.js                    # GET /health
└─ scripts/
   └─ gen-images.mjs                  # Claude/Gemini API 로 이미지 생성
```

---

## 한 번만 하면 되는 셋업 (Cloudflare 자동배포 연결)

GitHub 까지는 자동으로 push 되어 있다. **남은 단계는 단 1번의 클릭 작업**.

1. [dash.cloudflare.com](https://dash.cloudflare.com) 로그인
2. 좌측 **Workers & Pages** → **Create** → **Pages** → **Connect to Git**
3. 이 레포 (`lgt338-glitch/detail-pages-workspace`) 선택
4. Build 설정:
   - **Framework preset**: `None`
   - **Build command**: 비워두기
   - **Build output directory**: `products`
   - **Root directory**: `/`
5. **Save and Deploy**

끝. 이후로는 **`git push` 만 하면 자동으로 새 버전이 배포된다.**
PR 만들면 미리보기 URL 도 자동 생성됨.

### (선택) 라이선스 검증을 켜고 싶을 때

1. 대시보드 → **Workers & Pages** → **KV** → **Create namespace** → 이름 `LICENSES`
2. 만든 Pages 프로젝트 → **Settings** → **Functions** → **KV namespace bindings**
   → **Variable name**: `LICENSES`, **KV namespace**: 위에서 만든 것
3. 라이선스 키 추가:
   ```bash
   npx wrangler kv:key put --binding=LICENSES "LIC-XXXX-YYYY" \
     '{"plan":"lifetime","expiresAt":null,"maxDevices":3,"devices":[]}'
   ```

---

## API 동작 흐름 (펌웨어 받기)

```
[데스크탑 앱]                                              [Apple CDN]
    │                                                          ▲
    │ 1. GET /firmware/iPhone15,2                              │
    ▼                                                          │ 3. 사용자 PC가
[Cloudflare Pages Function]                                    │    직접 다운로드
    │                                                          │    (~6GB IPSW)
    │ 2. api.ipsw.me 캐시 응답:                                │    우리 트래픽 0
    │    { signed: [{ url: "https://updates.cdn-apple.com…" }] │
    ▼                                                          │
[데스크탑 앱이 url 그대로 받아서 ────────────────────────────────┘
```

응답 예시:
```json
{
  "device": { "identifier": "iPhone15,2", "name": "iPhone 14 Pro" },
  "signed": [
    {
      "version": "17.5.1",
      "buildid": "21F90",
      "url": "https://updates.cdn-apple.com/.../iPhone15,2_17.5.1_21F90_Restore.ipsw",
      "filesize": 6543210987,
      "sha1": "abc...",
      "md5": "def..."
    }
  ]
}
```

---

## 로컬에서 Functions 테스트

```bash
npx wrangler pages dev products
# → http://localhost:8788/firmware/iPhone15,2
# → http://localhost:8788/health
```

---

## 새 상세페이지 추가하기

1. `products/<슬러그>/index.html` 작성 — [CLAUDE.md](CLAUDE.md) 의 11섹션 골격을 따른다
2. `products/<슬러그>/assets/prompts/*.txt` 에 이미지 프롬프트
3. `node scripts/gen-images.mjs --product <슬러그>`
4. `products/index.html` 의 제품 목록에 링크 한 줄 추가
5. `git add . && git commit -m "feat: <슬러그> 상세페이지" && git push`
6. 1~2분 뒤 Cloudflare 가 자동으로 새 버전 배포

---

## 왜 이 구조인가

- **Cloudflare Pages**: 정적 파일 + 서버리스 함수를 한 곳에서 무료 배포, GitHub push 마다 자동 빌드
- **Apple CDN 직링크**: IPSW 파일 (5~7GB) 의 트래픽을 Apple 이 부담 → 우리는 메타데이터만 캐시
- **ipsw.me API 프록시**: 서명 상태(signed) 자동 필터링 + edge 캐시로 응답 빠르게
- **KV (선택)**: 라이선스 키 저장, 무료 한도 10만 read/일
