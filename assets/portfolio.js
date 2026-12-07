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

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const targets = document.querySelectorAll(
    '.section-head, .folder, .work-meta, .price-row, .step, .about-copy, .about-side > *, .faq-list details, .final-inner > *'
  );

  if (reduceMotion || !('IntersectionObserver' in window)) {
    targets.forEach((el) => el.classList.add('reveal', 'is-visible'));
    return;
  }

  const groups = new Map();
  targets.forEach((el) => {
    el.classList.add('reveal');
    const parent = el.parentElement;
    const index = groups.get(parent) || 0;
    groups.set(parent, index + 1);
    el.style.transitionDelay = `${Math.min(index * 60, 240)}ms`;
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
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
  );

  targets.forEach((el) => observer.observe(el));
})();
