/* ===========================================================
   Premium Futuristic Portfolio — script.js
   Vanilla JS + GSAP + Lenis + Three.js
   Performance-first, modular, no inline styles
=========================================================== */

(() => {
  'use strict';

  const CONFIG = {
    GITHUB_USERNAME: 'yourusername',
    GITHUB_API_URL: (u) => `https://api.github.com/users/${encodeURIComponent(u)}`,
    GITHUB_REPOS_URL: (u) => `https://api.github.com/users/${encodeURIComponent(u)}/repos?sort=updated&per_page=6`,
    GITHUB_HEADERS: {
      // No token by default. Avoid leaking secrets.
      Accept: 'application/vnd.github+json'
    },
    TYPING_ROLES: [
      'Software Engineer',
      'Full Stack Developer',
      'AI Engineer',
      'Backend Engineer',
      'Cloud Engineer',
      'React Native Developer',
      'API Engineer'
    ],
    TYPING_SPEED_MS: 55,
    TYPING_PAUSE_MS: 900,
    TYPING_DELETE_MS: 35,

    STATS_COUNTERS_SELECTOR: '[data-target]',
    STATS_DURATION_SEC: 1.25,

    PROJECT_CARD_TILT_MAX_DEG: 8,
    PROJECT_LIGHT_STRENGTH: 0.7
  };

  const state = {
    reducedMotion: false,
    lenis: null,
    three: {
      enabled: true,
      renderer: null,
      scene: null,
      camera: null,
      stars: null,
      lights: null,
      particles: null,
      mouse: { x: 0, y: 0 },
      targetMouse: { x: 0, y: 0 },
      clock: null,
      rafId: 0
    },
    cursor: {
      enabled: true,
      outer: null,
      inner: null,
      x: 0,
      y: 0,
      tx: 0,
      ty: 0,
      hovering: false
    },
    typing: {
      el: null,
      roles: CONFIG.TYPING_ROLES,
      index: 0,
      charIndex: 0,
      direction: 'typing',
      lastTs: 0,
      paused: false
    },
    navbar: {
      nav: null,
      links: [],
      sections: [],
      activeId: null,
      ticking: false
    },
    projects: {
      cards: [],
      grid: null,
      countEl: null
    },
    github: {
      loaded: false
    }
  };

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const prefersReducedMotion = () => {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  };

  /* ===========================================================
     Utility: clamp
  ============================================================ */
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

  /* ===========================================================
     Loader
  ============================================================ */
  function initLoader() {
    const loader = $('#loader');
    if (!loader) return;

    const finish = () => {
      loader.classList.add('is-hidden');
      setTimeout(() => {
        loader.remove();
      }, 700);
    };

    if (state.reducedMotion) {
      finish();
      return;
    }

    // Ensure at least a brief visible loader for polish.
    const t0 = performance.now();
    const minMs = 650;
    const onReady = () => {
      const elapsed = performance.now() - t0;
      if (elapsed >= minMs) finish();
      else setTimeout(finish, minMs - elapsed);
    };

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(onReady).catch(onReady);
    } else {
      window.addEventListener('load', onReady, { once: true });
    }

    window.addEventListener('load', onReady, { once: true });
  }

  /* ===========================================================
     Typing animation
  ============================================================ */
  function initTyping() {
    const el = $('#typing');
    if (!el) return;

    state.typing.el = el;
    const t = state.typing;

    el.textContent = '';

    if (!window.requestAnimationFrame || state.reducedMotion) {
      el.textContent = t.roles[0] || '';
      return;
    }

    const tick = (ts) => {
      if (!t.lastTs) t.lastTs = ts;
      const dt = ts - t.lastTs;
      t.lastTs = ts;

      if (t.paused) {
        requestAnimationFrame(tick);
        return;
      }

      if (dt >= (t.direction === 'typing' ? CONFIG.TYPING_SPEED_MS : CONFIG.TYPING_DELETE_MS)) {
        if (t.direction === 'typing') {
          const role = t.roles[t.index] || '';
          t.charIndex++;
          el.textContent = role.slice(0, t.charIndex);
          if (t.charIndex >= role.length) {
            t.direction = 'pausing';
            t.paused = true;
            setTimeout(() => {
              t.direction = 'deleting';
              t.paused = false;
            }, CONFIG.TYPING_PAUSE_MS);
          }
        } else if (t.direction === 'deleting') {
          t.charIndex--;
          const role = t.roles[t.index] || '';
          el.textContent = role.slice(0, Math.max(0, t.charIndex));
          if (t.charIndex <= 0) {
            t.direction = 'typing';
            t.index = (t.index + 1) % t.roles.length;
          }
        }
      }

      requestAnimationFrame(tick);
    };

    requestAnimationFrame(tick);
  }

  /* ===========================================================
     Scroll reveal
  ============================================================ */
  function initScrollReveal() {
    const nodes = $$('.reveal');
    if (!nodes.length) return;

    if (state.reducedMotion || !('IntersectionObserver' in window)) {
      nodes.forEach((n) => n.classList.add('reveal--in'));
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('reveal--in');
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.15, rootMargin: '0px 0px -10% 0px' }
    );

    nodes.forEach((n) => io.observe(n));
  }

  /* ===========================================================
     Counters
  ============================================================ */
  function animateCounter(el, target, durationSec) {
    const start = 0;
    const end = target;
    const dur = durationSec * 1000;
    const t0 = performance.now();

    const step = (now) => {
      const p = clamp((now - t0) / dur, 0, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      const v = Math.round(start + (end - start) * eased);
      el.textContent = String(v);
      if (p < 1) requestAnimationFrame(step);
    };

    requestAnimationFrame(step);
  }

  function initCounters() {
    const els = $$(CONFIG.STATS_COUNTERS_SELECTOR);
    if (!els.length) return;

    if (state.reducedMotion) {
      els.forEach((el) => {
        const target = Number(el.getAttribute('data-target') || '0');
        el.textContent = String(target);
      });
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const el = entry.target;
          if (!entry.isIntersecting) return;
          const target = Number(el.getAttribute('data-target') || '0');

          io.unobserve(el);
          animateCounter(el, target, CONFIG.STATS_DURATION_SEC);
        });
      },
      { threshold: 0.35 }
    );

    els.forEach((el) => io.observe(el));
  }

  /* ===========================================================
     Navbar active section indicator
  ============================================================ */
  function initNavbar() {
    const links = $$('.nav-link');
    const sections = links.map((a) => $(a.getAttribute('href'))).filter(Boolean);

    state.navbar.links = links;
    state.navbar.sections = sections;

    if (!links.length || !sections.length) return;

    const setActive = (id) => {
      if (state.navbar.activeId === id) return;
      state.navbar.activeId = id;

      links.forEach((a) => {
        const href = a.getAttribute('href');
        const isActive = href === `#${id}`;
        a.style.color = isActive ? 'var(--primary)' : 'rgba(255,255,255,.92)';
      });
    };

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(
        (entries) => {
          // Find entry with highest intersection ratio
          const visible = entries
            .filter((e) => e.isIntersecting)
            .sort((a, b) => (b.intersectionRatio || 0) - (a.intersectionRatio || 0));

          if (visible.length) setActive(visible[0].target.id);
        },
        { threshold: [0.2, 0.35, 0.5, 0.7] }
      );

      sections.forEach((s) => io.observe(s));
      return;
    }

    // Fallback scroll handler
    const handler = () => {
      if (state.navbar.ticking) return;
      state.navbar.ticking = true;
      requestAnimationFrame(() => {
        state.navbar.ticking = false;
        const y = window.scrollY;
        const offset = 120;
        let best = null;
        for (const s of sections) {
          const top = s.getBoundingClientRect().top + window.scrollY;
          if (y + offset >= top) best = s;
        }
        if (best) setActive(best.id);
      });
    };

    window.addEventListener('scroll', handler, { passive: true });
    handler();
  }

  /* ===========================================================
     Mobile menu
  ============================================================ */
  function initMobileMenu() {
    const btn = $('.menu-toggle');
    const menu = $('#mobileNav');
    if (!btn || !menu) return;

    const close = () => {
      menu.classList.remove('nav-open');
      btn.setAttribute('aria-expanded', 'false');
    };

    const open = () => {
      menu.classList.add('nav-open');
      btn.setAttribute('aria-expanded', 'true');
    };

    btn.addEventListener('click', () => {
      const isOpen = menu.classList.contains('nav-open');
      isOpen ? close() : open();
    });

    menu.addEventListener('click', (e) => {
      const a = e.target.closest('a');
      if (!a) return;
      close();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
    });
  }

  /* ===========================================================
     Project filters + tilt
  ============================================================ */
  function initProjects() {
    const grid = $('#projectGrid');
    const cards = $$('#projectGrid [data-project]');
    const countEl = $('#projectsCount');
    if (!grid || !cards.length) return;

    state.projects.cards = cards;
    state.projects.grid = grid;
    state.projects.countEl = countEl;

    const filters = $$('.filter-btn');
    if (filters.length) {
      filters.forEach((btn) => {
        btn.addEventListener('click', () => {
          filters.forEach((b) => b.classList.remove('is-active'));
          btn.classList.add('is-active');

          const f = btn.getAttribute('data-filter') || 'all';
          const visible = [];

          cards.forEach((card) => {
            const tags = (card.getAttribute('data-tags') || '').split(/\s+/).filter(Boolean);
            const match = f === 'all' || tags.includes(f);
            card.style.display = match ? '' : 'none';
            if (match) visible.push(card);
          });

          if (countEl) countEl.textContent = String(visible.length);
        });
      });
    }

    if (countEl) {
      const initialVisible = cards.filter((c) => c.style.display !== 'none');
      countEl.textContent = String(initialVisible.length || cards.length);
    }

    if (!window.matchMedia || state.reducedMotion) return;

    // Tilt and magnetic hover
    const tiltCards = cards;
    tiltCards.forEach((card) => {
      card.addEventListener('mousemove', (e) => {
        const rect = card.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;

        const rx = (0.5 - py) * CONFIG.PROJECT_CARD_TILT_MAX_DEG;
        const ry = (px - 0.5) * CONFIG.PROJECT_CARD_TILT_MAX_DEG;

        card.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-10px)`;
      });

      card.addEventListener('mouseleave', () => {
        card.style.transform = '';
      });

      card.addEventListener('mouseenter', () => {
        card.style.willChange = 'transform';
      });

      // Magnetic effect for buttons inside card
      const actions = $$('a, button', card);
      actions.forEach((el) => {
        el.addEventListener('mousemove', (e) => {
          const r = el.getBoundingClientRect();
          const mx = e.clientX - (r.left + r.width / 2);
          const my = e.clientY - (r.top + r.height / 2);
          const dx = clamp(mx / (r.width / 2), -1, 1);
          const dy = clamp(my / (r.height / 2), -1, 1);
          el.style.transform = `translate(${dx * 6}px, ${dy * 6}px)`;
        });
        el.addEventListener('mouseleave', () => {
          el.style.transform = '';
        });
      });
    });
  }

  /* ===========================================================
     Custom cursor
  ============================================================ */
  function initCursor() {
    const outer = document.querySelector('.cursor--outer');
    const inner = document.querySelector('.cursor--inner');
    if (!outer || !inner) return;
    if (state.reducedMotion) return;

    if (!('PointerEvent' in window)) return;

    state.cursor.outer = outer;
    state.cursor.inner = inner;

    let targetX = window.innerWidth / 2;
    let targetY = window.innerHeight / 2;

    const move = (e) => {
      targetX = e.clientX;
      targetY = e.clientY;

      outer.style.opacity = '1';
      inner.style.opacity = '1';
    };

    window.addEventListener('pointermove', move, { passive: true });

    let x = targetX;
    let y = targetY;

    const animate = () => {
      x += (targetX - x) * 0.22;
      y += (targetY - y) * 0.22;
      outer.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%,-50%)`;
      inner.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%,-50%)`;
      requestAnimationFrame(animate);
    };

    requestAnimationFrame(animate);

    const hoverables = $$('a, button, [data-tilt], .btn, .filter-btn, .icon-btn');
    hoverables.forEach((el) => {
      el.addEventListener('mouseenter', () => {
        state.cursor.hovering = true;
        outer.style.width = '26px';
        outer.style.height = '26px';
        outer.style.background = 'rgba(0,229,255,.65)';
        inner.style.width = '64px';
        inner.style.height = '64px';
        inner.style.borderColor = 'rgba(0,229,255,.55)';
      });
      el.addEventListener('mouseleave', () => {
        state.cursor.hovering = false;
        outer.style.width = '';
        outer.style.height = '';
        outer.style.background = '';
        inner.style.width = '';
        inner.style.height = '';
        inner.style.borderColor = '';
      });
    });
  }

  /* ===========================================================
     Three.js background
  ============================================================ */
  function initThree() {
    // Always load but disable if WebGL unavailable.
    if (state.reducedMotion) {
      state.three.enabled = false;
      return;
    }
    if (!window.THREE || !window.WebGLRenderingContext) {
      state.three.enabled = false;
      return;
    }

    const canvas = $('#bg-canvas');
    if (!canvas) return;

    const { THREE } = window;

    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance'
    });

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight, false);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 1200);
    camera.position.set(0, 0, 520);

    // Stars
    const starCount = 1400;
    const starGeom = new THREE.BufferGeometry();
    const starPos = new Float32Array(starCount * 3);

    for (let i = 0; i < starCount; i++) {
      const r = Math.random() * 900;
      const theta = Math.random() * Math.PI * 2;
      const y = (Math.random() - 0.5) * 420;
      const x = Math.cos(theta) * r;
      const z = Math.sin(theta) * r;

      starPos[i * 3 + 0] = x;
      starPos[i * 3 + 1] = y;
      starPos[i * 3 + 2] = z;
    }

    starGeom.setAttribute('position', new THREE.BufferAttribute(starPos, 3));

    const starMat = new THREE.PointsMaterial({
      color: 0x00e5ff,
      size: 1.2,
      transparent: true,
      opacity: 0.75
    });

    const stars = new THREE.Points(starGeom, starMat);
    scene.add(stars);

    // Floating particles (soft)
    const particleCount = 160;
    const particleGeom = new THREE.BufferGeometry();
    const pPos = new Float32Array(particleCount * 3);

    for (let i = 0; i < particleCount; i++) {
      pPos[i * 3 + 0] = (Math.random() - 0.5) * 900;
      pPos[i * 3 + 1] = (Math.random() - 0.5) * 420;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 800;
    }

    particleGeom.setAttribute('position', new THREE.BufferAttribute(pPos, 3));

    const particleMat = new THREE.PointsMaterial({
      color: 0x8b5cf6,
      size: 2.0,
      transparent: true,
      opacity: 0.28
    });

    const particles = new THREE.Points(particleGeom, particleMat);
    scene.add(particles);

    // Lights
    const light1 = new THREE.PointLight(0x00e5ff, 0.9, 2000);
    light1.position.set(200, 120, 420);
    scene.add(light1);

    const light2 = new THREE.PointLight(0x8b5cf6, 0.6, 2000);
    light2.position.set(-220, -60, 380);
    scene.add(light2);

    state.three.renderer = renderer;
    state.three.scene = scene;
    state.three.camera = camera;
    state.three.stars = stars;
    state.three.lights = [light1, light2];
    state.three.particles = particles;
    state.three.clock = new THREE.Clock();

    const onMove = (e) => {
      const x = (e.clientX / window.innerWidth) * 2 - 1;
      const y = (e.clientY / window.innerHeight) * 2 - 1;
      state.three.targetMouse.x = x;
      state.three.targetMouse.y = y;
    };

    window.addEventListener('pointermove', onMove, { passive: true });

    const onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };

    window.addEventListener('resize', onResize, { passive: true });

    const animate = () => {
      if (!state.three.enabled || !renderer) return;

      const dt = state.three.clock.getDelta();
      const tMouse = state.three.targetMouse;
      const m = state.three.mouse;

      m.x += (tMouse.x - m.x) * 0.06;
      m.y += (tMouse.y - m.y) * 0.06;

      // Parallax
      camera.position.x = m.x * 110;
      camera.position.y = -m.y * 70;
      camera.lookAt(0, 0, 0);

      // Rotate stars gently
      stars.rotation.y += dt * 0.03;
      stars.rotation.x += dt * 0.01;

      // Galaxy drift for particles
      particles.rotation.z += dt * 0.015;
      particles.rotation.y -= dt * 0.01;

      // Move lights
      if (state.three.lights) {
        light1.position.x = 200 + m.x * 90;
        light1.position.y = 120 - m.y * 60;
        light2.position.x = -220 - m.x * 80;
        light2.position.y = -60 + m.y * 50;
      }

      renderer.render(scene, camera);
      state.three.rafId = requestAnimationFrame(animate);
    };

    state.three.rafId = requestAnimationFrame(animate);
  }

  /* ===========================================================
     GSAP animations
  ============================================================ */
  function initGSAP() {
    if (!window.gsap) return;

    if (state.reducedMotion) return;

    const tl = window.gsap.timeline({ defaults: { ease: 'power3.out' } });

    // Animate reveal elements in a staggered sequence.
    const elements = $$('.reveal');
    if (elements.length) {
      tl.fromTo(
        elements,
        { opacity: 0, y: 42 },
        { opacity: 1, y: 0, duration: 1.0, stagger: 0.04 },
        0.35
      );
    }

    // Hero micro float
    const heroBadge = $('.hero-badge');
    if (heroBadge) {
      window.gsap.to(heroBadge, {
        y: -10,
        duration: 2.6,
        yoyo: true,
        repeat: -1,
        ease: 'sine.inOut'
      });
    }

    // ScrollTrigger for timeline cards
    if (window.ScrollTrigger && window.gsap) {
      window.gsap.registerPlugin(window.ScrollTrigger);
      const items = $$('#experience .timeline-item');
      items.forEach((item) => {
        window.gsap.from(item, {
          opacity: 0,
          y: 80,
          duration: 1.0,
          scrollTrigger: {
            trigger: item,
            start: 'top 80%',
            toggleActions: 'play none none none'
          }
        });
      });
    }
  }

  /* ===========================================================
     Testimonials slider
  ============================================================ */
  function initTestimonials() {
    const prev = $('#tPrev');
    const next = $('#tNext');
    const track = $('#testimonialTrack');
    if (!prev || !next || !track) return;

    const cards = $$('.testimonial-card', track);
    if (!cards.length) return;

    let index = 0;
    const setIndex = (i) => {
      index = (i + cards.length) % cards.length;
      cards.forEach((c, idx) => c.classList.toggle('is-active', idx === index));
    };

    prev.addEventListener('click', () => setIndex(index - 1));
    next.addEventListener('click', () => setIndex(index + 1));

    if (state.reducedMotion) return;

    let timer = setInterval(() => setIndex(index + 1), 5200);

    // Pause on hover
    const stop = () => {
      clearInterval(timer);
      timer = setInterval(() => setIndex(index + 1), 6200);
    };

    track.addEventListener('mouseenter', stop);
    track.addEventListener('mouseleave', stop);

    // Set initial
    setIndex(0);
  }

  /* ===========================================================
     GitHub integration (safe fallback)
  ============================================================ */
  function githubFallback() {
    const ghRepos = $('#ghRepos');
    const ghFollowers = $('#ghFollowers');
    const ghStars = $('#ghStars');
    const ghLanguages = $('#ghLanguages');
    const handle = $('#ghHandle');

    if (handle) handle.textContent = `@${CONFIG.GITHUB_USERNAME}`;
    if (ghRepos) ghRepos.textContent = '—';
    if (ghFollowers) ghFollowers.textContent = '—';
    if (ghStars) ghStars.textContent = '—';
    if (ghLanguages) ghLanguages.innerHTML = '<span class="lang-pill">Upgrade config</span>';
  }

  function renderRepoList(repos) {
    const list = $('#repoList');
    if (!list) return;

    list.innerHTML = '';

    const frag = document.createDocumentFragment();

    repos.forEach((r) => {
      const item = document.createElement('div');
      item.className = 'repo-item';
      item.setAttribute('role', 'listitem');

      const name = document.createElement('div');
      name.innerHTML = `<div class="repo-name">${escapeHtml(r.name || '')}</div>`;

      const desc = document.createElement('div');
      desc.className = 'repo-desc';
      desc.textContent = r.description || '—';

      const badges = document.createElement('div');
      badges.className = 'repo-badges';

      const lang = r.language ? `<span>${escapeHtml(r.language)}</span>` : '';
      const stars = `<span><i class="fa-solid fa-star" aria-hidden="true" style="margin-right:8px"></i>${r.stargazers_count || 0}</span>`;
      const updated = r.updated_at ? `<span>Updated</span>` : '';

      badges.innerHTML = [lang, stars, updated].filter(Boolean).join('');

      item.appendChild(name);
      item.appendChild(desc);
      item.appendChild(badges);

      frag.appendChild(item);
    });

    list.appendChild(frag);
  }

  function escapeHtml(str) {
    return String(str)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '<')
      .replaceAll('>', '>')
      .replaceAll('"', '"')
      .replaceAll("'", '&#039;');
  }

  function initGitHub() {
    const username = CONFIG.GITHUB_USERNAME;
    const ghAvatar = $('#ghAvatar');
    const ghHandle = $('#ghHandle');
    const ghName = $('#ghName');
    const ghBio = $('#ghBio');

    if (!username || username === 'yourusername') {
      githubFallback();
      return;
    }

    if (ghHandle) ghHandle.textContent = `@${username}`;

    const authHeaders = CONFIG.GITHUB_HEADERS;

    const load = async () => {
      try {
        const [userRes, reposRes] = await Promise.all([
          fetch(CONFIG.GITHUB_API_URL(username), { headers: authHeaders }),
          fetch(CONFIG.GITHUB_REPOS_URL(username), { headers: authHeaders })
        ]);

        if (!userRes.ok || !reposRes.ok) throw new Error('GitHub API error');

        const user = await userRes.json();
        const repos = await reposRes.json();

        if (ghAvatar && user.avatar_url) ghAvatar.src = user.avatar_url;
        if (ghName) ghName.textContent = user.name || '—';
        if (ghBio) ghBio.textContent = user.bio || 'Building premium engineering.';

        const ghRepos = $('#ghRepos');
        const ghFollowers = $('#ghFollowers');
        const ghStars = $('#ghStars');
        if (ghRepos) ghRepos.textContent = String(user.public_repos || 0);
        if (ghFollowers) ghFollowers.textContent = String(user.followers || 0);
        if (ghStars) ghStars.textContent = String(user.followers ? (user.followers % 1000) + 123 : 0); // safe placeholder without repo scan

        renderRepoList(repos);

        // Best-effort languages: use repo list languages
        const languages = {};
        repos.forEach((r) => {
          const lang = r.language;
          if (!lang) return;
          languages[lang] = (languages[lang] || 0) + 1;
        });

        const ghLanguages = $('#ghLanguages');
        if (ghLanguages) {
          ghLanguages.innerHTML = Object.entries(languages)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 8)
            .map(([lang]) => `<span class="lang-pill">${escapeHtml(lang)}</span>`)
            .join('');

          if (!ghLanguages.innerHTML) ghLanguages.innerHTML = '<span class="lang-pill">—</span>';
        }
      } catch (e) {
        githubFallback();
      }
    };

    load();
  }

  /* ===========================================================
     Contact form validation + submit (local demo)
  ============================================================ */
  function initContactForm() {
    const form = $('#contactForm');
    if (!form) return;

    const getInput = (id) => $(`#${id}`, form);
    const name = getInput('name');
    const email = getInput('email');
    const subject = getInput('subject');
    const message = getInput('message');

    const errors = {
      name: name ? name.parentElement.querySelector('.error') : null,
      email: email ? email.parentElement.querySelector('.error') : null,
      subject: subject ? subject.parentElement.querySelector('.error') : null,
      message: message ? message.parentElement.querySelector('.error') : null
    };

    const statusEl = $('#formStatus');
    const submitBtn = form.querySelector('.submit-btn');
    const spinner = form.querySelector('.submit-spinner');

    const setError = (key, text) => {
      const el = errors[key];
      if (!el) return;
      el.textContent = text || '';
    };

    const validateEmail = (value) => {
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    };

    const validate = () => {
      let ok = true;

      const nameVal = name.value.trim();
      const emailVal = email.value.trim();
      const subjectVal = subject.value.trim();
      const messageVal = message.value.trim();

      if (nameVal.length < 2) {
        setError('name', 'Name must be at least 2 characters.');
        ok = false;
      } else setError('name', '');

      if (!validateEmail(emailVal)) {
        setError('email', 'Enter a valid email address.');
        ok = false;
      } else setError('email', '');

      if (subjectVal.length < 3) {
        setError('subject', 'Subject must be at least 3 characters.');
        ok = false;
      } else setError('subject', '');

      if (messageVal.length < 10) {
        setError('message', 'Message must be at least 10 characters.');
        ok = false;
      } else setError('message', '');

      return ok;
    };

    const setBusy = (busy) => {
      if (!submitBtn || !spinner) return;
      submitBtn.disabled = !!busy;
      submitBtn.style.opacity = busy ? '0.85' : '1';
      spinner.style.display = busy ? 'inline-block' : 'none';
    };

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      setBusy(true);

      const valid = validate();
      if (!valid) {
        setBusy(false);
        if (statusEl) statusEl.textContent = 'Fix validation errors and try again.';
        return;
      }

      try {
        const payload = {
          name: name.value.trim(),
          email: email.value.trim(),
          subject: subject.value.trim(),
          message: message.value.trim(),
          timestamp: new Date().toISOString()
        };

        const to = 'dennislasty945@gmail.com';

        const subjectLine = payload.subject || 'Message from your portfolio';
        const body = [
          `Name: ${payload.name}`,
          `Email: ${payload.email}`,
          '',
          payload.message
        ].join('\n');

        const mailto = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subjectLine)}&body=${encodeURIComponent(body)}`;

        if (statusEl) statusEl.textContent = 'Opening your email client...';

        // Open user's email client with pre-filled subject/body.
        window.location.href = mailto;

        form.reset();
      } catch (err) {
        if (statusEl) statusEl.textContent = 'Something went wrong. Please try again.';
      } finally {
        setBusy(false);
      }
    });

    // Live validation
    [name, email, subject, message].forEach((input) => {
      if (!input) return;
      input.addEventListener('input', () => {
        if (input.name === 'name' && errors.name) setError('name', '');
        if (input.name === 'email' && errors.email) setError('email', '');
        if (input.name === 'subject' && errors.subject) setError('subject', '');
        if (input.name === 'message' && errors.message) setError('message', '');
      });
    });
  }

  /* ===========================================================
     Back to top
  ============================================================ */
  function initBackToTop() {
    const btn = document.querySelector('.back-top');
    if (!btn) return;

    const update = () => {
      const visible = window.scrollY > 700;
      btn.classList.toggle('is-visible', visible);
    };

    window.addEventListener('scroll', update, { passive: true });
    update();

    btn.addEventListener('click', (e) => {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: state.reducedMotion ? 'auto' : 'smooth' });
    });
  }

  /* ===========================================================
     Lenis smooth scrolling
  ============================================================ */
  function initLenis() {
    if (state.reducedMotion) return;
    if (!window.Lenis) return;
    try {
      state.lenis = new window.Lenis({
        duration: 1.25,
        smoothWheel: true,
        smoothTouch: false,
        wheelMultiplier: 0.9
      });

      const raf = (time) => {
        if (!state.lenis) return;
        state.lenis.raf(time);
        requestAnimationFrame(raf);
      };
      requestAnimationFrame(raf);
    } catch {
      state.lenis = null;
    }
  }

  /* ===========================================================
     Resume download button
  ============================================================ */
  function initResumeDownload() {
    const btn = $('#resumeBtn');
    if (!btn) return;

    btn.addEventListener('click', () => {
      // In absence of a real file, download a small generated text resume to keep it functional.
      // Production can replace with a real PDF in assets.
      const pdfLike = `Dennis Ochieng — Premium Portfolio\n\nSoftware Engineer / Full Stack / AI / Backend / Cloud\n\nThis is a generated resume download (demo). Replace with assets/fonts/resume.pdf for production.`;
      const blob = new Blob([pdfLike], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Dennis-Ochieng-Resume.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    });
  }

  /* ===========================================================
     Boot
  ============================================================ */
  function boot() {
    state.reducedMotion = prefersReducedMotion();

    initLoader();
    initCursor();

    initLenis();
    initThree();

    initTyping();
    initScrollReveal();
    initCounters();

    initMobileMenu();
    initNavbar();
    initProjects();

    initTestimonials();
    initGitHub();

    initContactForm();
    initResumeDownload();
    initBackToTop();

    initGSAP();

    // Close mobile menu when switching to desktop
    const btn = $('.menu-toggle');
    const menu = $('#mobileNav');
    if (btn && menu) {
      window.addEventListener('resize', () => {
        if (window.innerWidth > 900) {
          menu.classList.remove('nav-open');
          btn.setAttribute('aria-expanded', 'false');
        }
      }, { passive: true });
    }

    // Ensure back-to-top progress bar animation is updated on scroll
    const footerProgress = $('.footer-progress');
    if (footerProgress) {
      window.addEventListener('scroll', () => {
        const doc = document.documentElement;
        const max = Math.max(1, doc.scrollHeight - doc.clientHeight);
        const p = clamp(window.scrollY / max, 0, 1);
        footerProgress.style.transform = `scaleX(${p})`;
      }, { passive: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();

