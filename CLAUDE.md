# CLAUDE.md — 제품 상세페이지 작업 지침

> VS Code Claude Code 가 이 워크스페이스에서 **제품 상세페이지**를 만들 때 따라야 하는 지침서.
> 목표: "전문 디자이너가 작업한 듯한 트렌디한 상세페이지"를 일관된 톤으로 양산한다.

---

## 0. 워크스페이스 규칙

- **출력물**: 한 제품당 하나의 폴더. 예: `products/<제품슬러그>/`
- **기술 스택 기본값**: 정적 HTML / CSS / JS (외부 빌드 도구·프레임워크 없음)
  - 별도 지시가 없으면 위 스택 유지. React/Next 등은 사용자가 명시할 때만.
- **파일 명**: `index.html` (제품 폴더 루트), `styles.css`, `script.js`
- **공용 토큰**은 `styles.css` 상단의 `:root` 변수로 일원화
- **이미지**: 모두 `assets/generated/` 안에 (외부 핫링크 금지)

폴더 예시:
```
detail-pages-workspace/
├─ CLAUDE.md
├─ scripts/
│   └─ gen-images.mjs        ← 공용 이미지 생성 스크립트
└─ products/
   └─ <제품슬러그>/
      ├─ index.html
      ├─ styles.css
      ├─ script.js
      └─ assets/
         ├─ prompts/         ← 이미지별 .txt 프롬프트
         └─ generated/       ← API 결과물 (커밋 O)
```

---

## 1. 상세페이지 필수 섹션 (위→아래 순서 고정)

| # | 섹션 | 내용 | 비고 |
|---|---|---|---|
| 1 | **Hero** | 제품명·한 줄 카피·CTA 2개·메인 제품샷 | full-bleed gradient bg |
| 2 | **Trust bar** | 별점·다운로드 수·미디어 로고·보증 마크 | 회색조 한 줄 |
| 3 | **Pain → Solution** | "이런 문제 있죠? → 우린 이렇게 해결" 3블록 | 좌우 split |
| 4 | **Feature Showcase** | 핵심 기능 3~6개 (아이콘 + 스크린샷) | 카드 그리드 |
| 5 | **How it Works** | 1·2·3·4 단계, 각 단계마다 이미지 1장 | 가로 스크롤 가능 |
| 6 | **Before / After** | 슬라이더 또는 비교 카드 | 시각 차이 큰 케이스 |
| 7 | **Spec & Compatibility** | 지원 OS · 기기 · 파일 형식 표 | 단순 table |
| 8 | **Pricing** | 1개월 · 1년 · 평생 (할인율, 추천 배지) | 카드 3개 |
| 9 | **Reviews** | 실 사용자 후기 6~9개 (별점 + 출처) | masonry |
| 10 | **FAQ** | 아코디언 6~10문항 | `<details>` 사용 |
| 11 | **Final CTA** | 대형 배너 + 무료체험/구매 버튼 | 풀 배경 |

> 순서를 함부로 바꾸지 말 것. 카피·이미지만 제품에 맞게 갈아끼운다.
> 제품 성격상 빼야 한다고 판단되면 **빼는 이유를 HTML 주석에 명시**.

---

## 2. 디자인 시스템 (트렌디 톤 고정값)

### 컬러 토큰 (제품 시작 시 `--brand` 1개만 정하면 나머지는 그대로)

```
--bg            : #ffffff
--bg-soft       : #fafafa
--ink           : #1d1d1f
--ink-soft      : #515154
--brand         : #007aff      /* ← 제품마다 교체 가능 */
--brand-deep    : color-mix(in srgb, var(--brand) 75%, #000)
--accent        : #ff6b00
--danger        : #ff3b30
--success       : #34c759
--line          : #ececec
```

Hero 배경 그라데이션 예시:
```css
background: linear-gradient(135deg,
  color-mix(in srgb, var(--brand) 8%, #fff) 0%,
  #ffffff 60%,
  #fff5ec 100%);
```

### 타이포

- 폰트 스택 기본값:
  `-apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Pretendard", "Segoe UI", "Noto Sans KR", sans-serif`
- 스케일: `12 / 14 / 16 / 20 / 28 / 40 / 64`
- Hero h1: `64px / weight 800 / letter-spacing -1.5px / line-height 1.05`
- Section title: `40px / weight 800 / letter-spacing -0.8px`
- Body: `16px / line-height 1.7 / color var(--ink-soft)`

### 레이아웃

- 컨테이너: `max-width: 1280px; margin: 0 auto; padding: 0 24px;`
- 섹션 수직 패딩: `padding: 120px 0;` (모바일 `64px 0`)
- 그리드 간격: `gap: 24px` (카드) / `gap: 16px` (텍스트)
- 라운드: 카드 `16px`, 버튼 `999px`, 이미지 `20px`

### 그림자

```
--shadow-sm   : 0 2px 8px rgba(0,0,0,0.04);
--shadow-md   : 0 8px 24px rgba(0,0,0,0.06);
--shadow-lg   : 0 18px 48px rgba(0,0,0,0.12);
--shadow-brand: 0 12px 36px color-mix(in srgb, var(--brand) 35%, transparent);
```

### 모션 (과하지 않게)

- 호버: `transition: transform .2s ease, box-shadow .2s ease;`
- 스크롤 등장: `IntersectionObserver` + `opacity 0→1 / translateY 16px→0` (0.5s ease-out)
- Hero 제품샷: 마우스 패럴랙스 6px 이내
- **금지**: bounce, 무한 회전, autoplay 영상 사운드 on

### 트렌드 디테일 (각 페이지에 최소 1개 채용)

- Hero 뒤 **soft blob blur** (`filter: blur(80px)` 큰 원형 그라데이션)
- Feature 카드 hover 시 **3D tilt** (`transform: perspective(800px) rotateX/Y`)
- 섹션 사이 **noise overlay** (SVG noise data URL, opacity 0.03)
- 큰 영문 outline 타이포 1줄 (예: `FEATURES.`) — section divider
- 둥근 마키(marquee) — 사용자 로고/별점이 천천히 흐름

---

## 3. 이미지 — Claude / Gemini API 연동

### 3-1. 두 API 역할 분담

| 용도 | 모델 | 이유 |
|---|---|---|
| **실제 사진 같은 컷** (제품 무드샷, 라이프스타일) | **Gemini 2.5 Flash Image (nano-banana)** | 사진 합성 강함 |
| **UI 모킹·일러스트·아이콘** | **Claude** (SVG 코드 생성 또는 Imagen 호출) | 벡터·아이콘 정밀 |
| **기기 목업에 스크린샷 합성** | Gemini (편집 모드, reference image 입력) | 참조 이미지 지원 |

> 한쪽 키가 없으면 다른 쪽 + 로컬 SVG placeholder 로 자동 폴백.

### 3-2. `scripts/gen-images.mjs` 동작 사양

1. `products/<제품>/assets/prompts/<filename>.txt` 를 읽는다.
2. **첫 줄** = 모델 선택 토큰 — `#gemini` 또는 `#claude`
3. **둘째 줄** = 사이즈 — `@1920x1080` 형식
4. **나머지** = 프롬프트 본문
5. 환경 변수
   - `GEMINI_API_KEY`
   - `ANTHROPIC_API_KEY`
6. 결과는 WebP (q=82) 로 저장, 같은 베이스명으로 `assets/generated/` 에.
7. 캐시: 동일 prompt hash 가 이미 존재하면 스킵.
8. 실패 시 `<filename>.placeholder.svg` 생성 후 다음 파일 진행 (전체 빌드 안 막힘).

CLI:
```bash
node scripts/gen-images.mjs --product <slug>
node scripts/gen-images.mjs --all
node scripts/gen-images.mjs --product <slug> --force   # 캐시 무시
```

### 3-3. 프롬프트 베이스라인 (디자이너 톤 강제)

사진 프롬프트 끝에 **항상** 붙인다:
```
Studio quality, professional product photography,
clean composition, soft natural lighting from upper left,
shallow depth of field, ultra-detailed, 8k, color graded with
warm highlights + cool shadows, no text, no logo, no watermark.
```

UI 일러스트 프롬프트 끝에:
```
Flat vector style, modern UI illustration,
2-color brand palette (primary + lighter tint),
generous whitespace, no text, centered composition.
```

### 3-4. HTML 안에서 이미지 쓰는 법

```html
<picture>
  <source srcset="assets/generated/hero-1920.webp" type="image/webp">
  <img src="assets/generated/hero-1920.jpg"
       alt="제품 핵심 가치를 드러내는 한 줄 설명"
       loading="lazy" width="1920" height="1080">
</picture>
```

- Hero 만 `loading="eager"` + `fetchpriority="high"`
- 모든 `<img>` 에 `width / height` 명시 (CLS 방지)
- `alt` 는 파일명 X — **제품 가치**를 드러내는 문장

---

## 4. 새 상세페이지 표준 절차

1. `products/<제품슬러그>/` 폴더 생성
2. 직전 제품의 `index.html` 을 템플릿으로 복사 → 카피만 교체
3. **§1 의 11개 섹션 골격**을 모두 채운다 (빈 섹션 금지)
4. `styles.css` 상단 `--brand` 변수 한 줄만 교체
5. `assets/prompts/` 안에 이미지별 `.txt` 작성 (§3-2 형식)
6. `node scripts/gen-images.mjs --product <slug>` 실행
7. 마음에 안 들면 **프롬프트만 수정** 후 재실행 — HTML 변경 X
8. 로컬에서 시각 확인 + 라이트하우스 모바일 점수 **85 이상**
9. git commit & push

---

## 5. 코드 품질 규칙

- 외부 CSS/JS 프레임워크 추가 **금지** (현재 무의존성 유지)
- 인라인 스타일 최소화. 공용 토큰은 `:root` 에 추가
- 같은 디자인 컴포넌트가 2번 이상 나오면 클래스로 추출
- 1500줄 넘는 HTML 은 `<!-- ============ HERO ============ -->` 주석으로 섹션 구분
- **금지**: jQuery, 광고/추적 스크립트, 알 수 없는 외부 폰트 CDN
- 이벤트 핸들러는 `<button onclick="...">` 직접 박지 말고 파일 끝 `<script>` 에서 위임

---

## 6. Push 직전 자가 점검

- [ ] §1 의 11개 섹션이 모두 존재한다 (또는 뺀 이유가 주석으로 남았다)
- [ ] Hero LCP 가 1초 안에 발생 (이미지 eager + WebP)
- [ ] CTA 버튼이 화면 4곳 이상에 자연스럽게 노출된다
- [ ] 모바일 320px 폭에서 가로 스크롤이 발생하지 않는다
- [ ] 모든 이미지에 `width/height` + 의미 있는 `alt`
- [ ] 새로 만든 모든 이미지는 `assets/generated/` 안에 있다 (외부 URL 직링크 X)
- [ ] `--brand` 변수만 바꿔도 페이지 색감이 어색하지 않다

---

## 7. 자주 하는 실수 (반복 금지)

- 섹션을 줄여서 페이지가 짧아지는 것 — **무조건 11섹션** (뺄 땐 주석으로 사유)
- 색을 임의로 추가하는 것 — **§2 토큰만 사용**
- Hero 에 stock 사진 가져다 쓰는 것 — **반드시 API 로 생성**
- API 키를 HTML/JS 에 박는 것 — **`process.env` (Node 스크립트)에서만**
- `loading`, `width/height`, `alt` 누락 — 페이지 품질 점수 다 깎임

---

## 8. 도구 빠른 참조

- IDE: VS Code + Claude Code 확장
- 대화 모델: **Claude Opus 4.7** (디자인 판단) / **Sonnet 4.6** (양산)
- 이미지: **Gemini 2.5 Flash Image** (사진) / Claude SVG·Imagen (일러스트)
- 한 번에 여러 제품 X — **1제품 끝까지 마감 → 다음 제품**

---

이 문서가 모호하면 *문서를 먼저 고치고* 그 다음 코드를 만질 것.
