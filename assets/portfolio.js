(() => {
  const params = new URLSearchParams(location.search);
  if (params.has('snap')) {
    document.documentElement.classList.add('snap');
  }
  const view = params.get('view');
  if (view) {
    document.getElementById(view)?.scrollIntoView({ block: 'start' });
  }

  const body = document.body;
  const menu = document.getElementById('menu');
  const veil = document.getElementById('menuVeil');
  const toggle = document.getElementById('menuToggle');
  const closeBtn = document.getElementById('menuClose');
  const header = document.querySelector('.site-header');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const setMenu = (open) => {
    if (!menu || !toggle) return;
    body.classList.toggle('menu-open', open);
    menu.setAttribute('aria-hidden', String(!open));
    toggle.setAttribute('aria-expanded', String(open));
    if (open) {
      closeBtn?.focus({ preventScroll: true });
    } else {
      toggle.focus({ preventScroll: true });
    }
  };

  toggle?.addEventListener('click', () => setMenu(!body.classList.contains('menu-open')));
  closeBtn?.addEventListener('click', () => setMenu(false));
  veil?.addEventListener('click', () => setMenu(false));
  menu?.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setMenu(false)));

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && body.classList.contains('menu-open')) {
      setMenu(false);
    }
  });

  const onScroll = () => {
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 10);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- hero: прогресс сцены --p ---------- */
  const hero = document.querySelector('.hero');
  const desktop = window.matchMedia('(min-width: 1024px)');
  if (hero) {
    let ticking = false;
    let visible = true;
    const updateHero = () => {
      ticking = false;
      if (!desktop.matches || reduceMotion) {
        hero.style.setProperty('--p', '0');
        hero.classList.remove('is-works', 'works-ready');
        return;
      }
      const rect = hero.getBoundingClientRect();
      const range = hero.offsetHeight - window.innerHeight;
      const p = range > 0 ? Math.min(1, Math.max(0, -rect.top / range)) : 0;
      hero.style.setProperty('--p', p.toFixed(4));
      hero.classList.toggle('is-works', p > 0.55);
      hero.classList.toggle('works-ready', p > 0.42);
    };
    const requestHero = () => {
      if (!visible || ticking) return;
      ticking = true;
      requestAnimationFrame(updateHero);
    };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        visible = entries[0].isIntersecting;
        if (visible) requestHero();
      }).observe(hero);
    }
    window.addEventListener('scroll', requestHero, { passive: true });
    window.addEventListener('resize', requestHero);
    desktop.addEventListener?.('change', requestHero);
    updateHero();
  }

  /* ---------- финал: медленный наезд кадра ---------- */
  const finalSection = document.querySelector('.final');
  if (finalSection && !reduceMotion) {
    let ticking = false;
    const updateFinal = () => {
      ticking = false;
      const rect = finalSection.getBoundingClientRect();
      const vh = window.innerHeight;
      const fp = Math.min(1, Math.max(0, (vh - rect.top) / (vh + rect.height)));
      finalSection.style.setProperty('--fp', fp.toFixed(3));
    };
    window.addEventListener('scroll', () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(updateFinal);
      }
    }, { passive: true });
    updateFinal();
  }

  /* ---------- процесс: заполнение вертикальной линии ---------- */
  const processSection = document.querySelector('.process');
  const processRail = document.querySelector('.process-rail');
  if (processSection && processRail && !reduceMotion) {
    let ticking = false;
    const updateRail = () => {
      ticking = false;
      const rect = processSection.getBoundingClientRect();
      const vh = window.innerHeight;
      const sp = Math.min(1, Math.max(0, (vh * 0.75 - rect.top) / (rect.height * 0.8)));
      processRail.style.setProperty('--sp', sp.toFixed(3));
    };
    window.addEventListener('scroll', () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(updateRail);
      }
    }, { passive: true });
    updateRail();
  }

  /* ---------- появление секций ---------- */
  const revealTargets = document.querySelectorAll(
    '.section-head, .services-head > *, .folder, .work-meta, .service-list > li, .extra-card, .result-grid > li, .step, .author-photo, .author-copy > *, .seo-grid > *, .faq-list details, .final-inner > *'
  );

  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealTargets.forEach((el) => el.classList.add('reveal', 'is-visible'));
  } else {
    const groups = new Map();
    revealTargets.forEach((el) => {
      el.classList.add('reveal');
      const parent = el.parentElement;
      const index = groups.get(parent) || 0;
      groups.set(parent, index + 1);
      el.style.transitionDelay = `${Math.min(index * 70, 280)}ms`;
    });

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0.08 }
    );

    revealTargets.forEach((el) => observer.observe(el));
  }

  /* ---------- заголовки: слова загораются по мере прокрутки ---------- */
  if (!reduceMotion) {
    const headings = Array.from(document.querySelectorAll('[data-words]'));

    const wrapNode = (node) => {
      if (node.nodeType === 3) {
        const text = node.textContent;
        if (!text.trim()) return;
        const frag = document.createDocumentFragment();
        text.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) {
            frag.appendChild(document.createTextNode(part));
            return;
          }
          const span = document.createElement('span');
          span.className = 'w';
          span.textContent = part;
          frag.appendChild(span);
        });
        node.parentNode.replaceChild(frag, node);
      } else if (node.nodeType === 1) {
        Array.from(node.childNodes).forEach(wrapNode);
      }
    };

    headings.forEach((heading) => Array.from(heading.childNodes).forEach(wrapNode));

    if (headings.length) {
      let ticking = false;
      const updateWords = () => {
        ticking = false;
        const vh = window.innerHeight;
        headings.forEach((heading) => {
          const rect = heading.getBoundingClientRect();
          const progress = Math.min(1, Math.max(0, (vh * 0.85 - rect.top) / (vh * 0.5)));
          const words = heading.querySelectorAll('.w');
          const count = Math.round(progress * words.length);
          words.forEach((word, index) => word.classList.toggle('on', index < count));
        });
      };
      const requestWords = () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(updateWords);
        }
      };
      window.addEventListener('scroll', requestWords, { passive: true });
      window.addEventListener('resize', requestWords);
      updateWords();
    }
  }
})();
