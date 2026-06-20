/* ============================================================
 * Aurelia — interactions
 *   - 스크롤 등장 (IntersectionObserver)
 *   - Hero 마우스 패럴랙스 (6px 이내)
 *   - Before/After 비교 슬라이더
 *   - reduced-motion 사용자는 자동 비활성화
 * ============================================================ */
(() => {
  const prefersReduce =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- 1. scroll reveal ----------
  const revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && !prefersReduce) {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add("is-in");
            io.unobserve(e.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    );
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("is-in"));
  }

  // ---------- 2. hero parallax ----------
  if (!prefersReduce) {
    const hero = document.querySelector(".hero");
    const art = document.querySelector("[data-parallax]");
    if (hero && art) {
      let raf = 0;
      let tx = 0,
        ty = 0;
      hero.addEventListener("mousemove", (e) => {
        const r = hero.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5; // -0.5 ~ 0.5
        const y = (e.clientY - r.top) / r.height - 0.5;
        tx = x * 12; // 최대 ±6px
        ty = y * 12;
        if (!raf) {
          raf = requestAnimationFrame(() => {
            art.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
            raf = 0;
          });
        }
      });
      hero.addEventListener("mouseleave", () => {
        art.style.transform = "";
      });
    }
  }

  // ---------- 3. before / after slider ----------
  document.querySelectorAll("[data-compare]").forEach((root) => {
    const range = root.querySelector("[data-compare-range]");
    if (!range) return;
    const apply = (v) => {
      const pct = Math.max(0, Math.min(100, Number(v)));
      root.style.setProperty("--pos", pct + "%");
      range.setAttribute("aria-valuenow", String(pct));
    };
    apply(range.value);
    range.addEventListener("input", () => apply(range.value));
    range.addEventListener("change", () => apply(range.value));

    // 키보드 접근성 — 화살표는 input 기본동작이 처리하지만
    // ↑↓ 도 좌우와 같은 효과를 내도록 보강
    range.addEventListener("keydown", (e) => {
      if (e.key === "ArrowUp") {
        e.preventDefault();
        range.value = Math.min(100, Number(range.value) + 2);
        apply(range.value);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        range.value = Math.max(0, Number(range.value) - 2);
        apply(range.value);
      }
    });
  });

  // ---------- 4. FAQ — 한 번에 하나만 열림 ----------
  const faqItems = document.querySelectorAll(".faq__item");
  faqItems.forEach((item) => {
    item.addEventListener("toggle", () => {
      if (item.open) {
        faqItems.forEach((other) => {
          if (other !== item) other.open = false;
        });
      }
    });
  });

  // ---------- 5. 부드러운 스크롤 (해시 클릭) ----------
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute("href").slice(1);
    if (!id) return;
    const target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({
      behavior: prefersReduce ? "auto" : "smooth",
      block: "start",
    });
    history.replaceState(null, "", "#" + id);
  });
})();
