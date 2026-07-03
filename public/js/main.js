/* ==========================================================================
   LearnLith Consultech — interactivity
   ========================================================================== */
(function () {
  'use strict';

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const DATA = window.LEARNLITH_DATA || { programs: [], testimonials: [], partners: [] };
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const PROGRAM_ICONS = {
    briefcase: 'M10 2h4a2 2 0 0 1 2 2v2h4a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4V4a2 2 0 0 1 2-2zm4 4V4h-4v2h4z',
    code: 'M9.4 16.6 4.8 12l4.6-4.6L8 6l-6 6 6 6 1.4-1.4zm5.2 0L19.2 12l-4.6-4.6L16 6l6 6-6 6-1.4-1.4z',
    chart: 'M4 13h3v7H4v-7zm5-5h3v12H9V8zm5-5h3v17h-3V3zm5 8h3v9h-3v-9z',
    book: 'M6 2h13a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H6a1 1 0 0 0-1 1h14v2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm0 15.05c.16-.03.33-.05.5-.05H18V4H6v13.05z',
  };

  const svgIcon = (path, cls = 'ico') =>
    `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;

  /* ----------------------------------------------------------------------
     Toast
  ---------------------------------------------------------------------- */
  const toastEl = $('#toast');
  let toastTimer;
  function toast(message, type = 'success') {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.className = `toast toast--${type} is-visible`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 4200);
  }

  /* ----------------------------------------------------------------------
     Render: University partners (duplicated for seamless marquee)
  ---------------------------------------------------------------------- */
  function renderPartners() {
    const track = $('#partnersTrack');
    if (!track) return;
    const item = (p) => {
      const visual = p.logo
        ? `<img class="partner-logo__img" src="${p.logo}" alt="${p.name}" loading="lazy" data-initial="${p.name.charAt(0)}" data-color="${p.color}">`
        : `<span class="dot-badge" style="background:${p.color}">${p.name.charAt(0)}</span>`;
      return `<div class="partner-logo" title="${p.name}">${visual}</div>`;
    };
    const html = DATA.partners.map(item).join('');
    track.innerHTML = html + html; // duplicate so the -50% marquee loops seamlessly

    // If a logo image is missing/broken, gracefully fall back to the coloured initials badge.
    $$('.partner-logo__img', track).forEach((img) => {
      img.addEventListener('error', () => {
        const badge = document.createElement('span');
        badge.className = 'dot-badge';
        badge.style.background = img.dataset.color || '#0a2a66';
        badge.textContent = img.dataset.initial || '';
        img.replaceWith(badge);
      });
    });
  }

  /* ----------------------------------------------------------------------
     Render: Programs
  ---------------------------------------------------------------------- */
  function renderPrograms() {
    const grid = $('#programsGrid');
    if (!grid) return;

    grid.innerHTML = DATA.programs
      .map((p, i) => {
        const levelClass = p.level === 'PG' ? 'level--pg' : 'level--ug';
        const levelText = p.level === 'PG' ? 'Postgraduate' : 'Undergraduate';
        const iconPath = PROGRAM_ICONS[p.icon] || PROGRAM_ICONS.book;

        const chipsBlock = p.specializations
          ? `
            <button class="chips-toggle" data-chips="${i}" type="button">
              View Specializations ${svgIcon('M7 10l5 5 5-5z')}
            </button>
            <div class="chips" id="chips-${i}">
              ${p.specializations.map((s) => `<span class="chip">${s}</span>`).join('')}
            </div>`
          : '';

        return `
        <article class="program-card reveal">
          <div class="program-card__top">
            <span class="program-card__ico">${svgIcon(iconPath)}</span>
            <span class="program-card__level ${levelClass}">${levelText}</span>
          </div>
          <h3>${p.name}</h3>
          <div class="program-card__meta">
            <span>${svgIcon('M12 8v5l4 2 .8-1.3-3.3-2V8H12zm0-6a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16z')} ${p.duration}</span>
            <span>${svgIcon('M12 3 1 9l11 6 9-4.9V17h2V9L12 3z')} ${p.eligibility}</span>
            <span class="program-card__fee">${svgIcon('M13 3v2.3c1.9.4 3.2 1.6 3.3 3.2h-2c-.1-.8-.9-1.4-2.3-1.4-1.5 0-2.3.6-2.3 1.4 0 .7.6 1.1 2.6 1.6 2.6.6 4.1 1.5 4.1 3.5 0 1.7-1.3 2.9-3.4 3.2V21h-2v-2.3c-2-.4-3.4-1.6-3.5-3.4h2c.1.9 1 1.5 2.5 1.5s2.4-.6 2.4-1.4c0-.7-.6-1.2-2.6-1.6C9.6 12.6 8 11.8 8 9.8c0-1.6 1.3-2.8 3.3-3.2V3h2z')} Starting <b>${p.fee}</b></span>
          </div>
          ${chipsBlock}
          <a href="#lead-form" class="btn btn--primary btn--block btn--sm" data-apply data-program="${p.name}">Apply Now</a>
        </article>`;
      })
      .join('');

    // Specialization chips toggle
    $$('.chips-toggle', grid).forEach((btn) => {
      btn.addEventListener('click', () => {
        const chips = $('#chips-' + btn.dataset.chips);
        const open = chips.classList.toggle('is-open');
        btn.classList.toggle('is-open', open);
        btn.firstChild.textContent = open ? 'Hide Specializations ' : 'View Specializations ';
      });
    });

    // (Program card "Apply" buttons open the apply modal via [data-apply];
    //  the chosen program is pre-filled there — see initApplyModal.)
  }

  /* ----------------------------------------------------------------------
     Render + logic: Testimonials carousel
  ---------------------------------------------------------------------- */
  function initCarousel() {
    const track = $('#carouselTrack');
    const dotsWrap = $('#carouselDots');
    if (!track) return;

    const initials = (name) => name.split(' ').map((n) => n[0]).slice(0, 2).join('');

    track.innerHTML = DATA.testimonials
      .map(
        (t) => `
      <div class="tcard">
        <div class="tcard__inner">
          <div class="tcard__stars">★★★★★</div>
          <p class="tcard__quote">${t.quote}</p>
          <div class="tcard__person">
            <span class="tcard__avatar" style="background:${t.color}">${initials(t.name)}</span>
            <div>
              <div class="tcard__name">${t.name}</div>
              <div class="tcard__meta">${t.course}</div>
              <span class="tcard__outcome">${t.outcome}</span>
            </div>
          </div>
        </div>
      </div>`
      )
      .join('');

    const cards = $$('.tcard', track);
    let perView = getPerView();
    let index = 0;
    let maxIndex = Math.max(0, cards.length - perView);

    function getPerView() {
      if (window.innerWidth <= 620) return 1;
      if (window.innerWidth <= 1024) return 2;
      return 3;
    }

    function buildDots() {
      dotsWrap.innerHTML = '';
      const pages = maxIndex + 1;
      for (let i = 0; i < pages; i++) {
        const b = document.createElement('button');
        b.setAttribute('aria-label', 'Go to review ' + (i + 1));
        b.addEventListener('click', () => go(i));
        dotsWrap.appendChild(b);
      }
    }

    function update() {
      const cardWidth = 100 / perView;
      track.style.transform = `translateX(-${index * cardWidth}%)`;
      $$('button', dotsWrap).forEach((d, i) => d.classList.toggle('is-active', i === index));
    }

    function go(i) {
      index = Math.max(0, Math.min(i, maxIndex));
      update();
    }

    const next = () => go(index >= maxIndex ? 0 : index + 1);
    const prev = () => go(index <= 0 ? maxIndex : index - 1);

    $('#carouselNext').addEventListener('click', next);
    $('#carouselPrev').addEventListener('click', prev);

    buildDots();
    update();

    // Autoplay (pause on hover / reduced motion)
    let timer;
    function play() {
      if (prefersReduced) return;
      stop();
      timer = setInterval(next, 5000);
    }
    function stop() { clearInterval(timer); }
    const carousel = $('#carousel');
    carousel.addEventListener('mouseenter', stop);
    carousel.addEventListener('mouseleave', play);
    play();

    // Basic touch swipe
    let startX = 0;
    track.addEventListener('touchstart', (e) => { startX = e.touches[0].clientX; stop(); }, { passive: true });
    track.addEventListener('touchend', (e) => {
      const dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 40) (dx < 0 ? next : prev)();
      play();
    });

    // Recalculate on resize
    let rt;
    window.addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => {
        const pv = getPerView();
        if (pv !== perView) {
          perView = pv;
          maxIndex = Math.max(0, cards.length - perView);
          index = Math.min(index, maxIndex);
          buildDots();
          update();
        }
      }, 200);
    });
  }

  /* ----------------------------------------------------------------------
     Reveal on scroll
  ---------------------------------------------------------------------- */
  function initReveal() {
    const els = $$('.reveal');
    if (prefersReduced || !('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    els.forEach((el) => io.observe(el));
  }

  /* ----------------------------------------------------------------------
     Animated counters
  ---------------------------------------------------------------------- */
  function animateCount(el) {
    const target = parseFloat(el.dataset.count || '0');
    const decimals = parseInt(el.dataset.decimals || '0', 10);
    const suffix = el.dataset.suffix || '';
    const duration = 1600;
    const start = performance.now();

    function frame(now) {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const val = target * eased;
      el.textContent =
        (decimals ? val.toFixed(decimals) : Math.floor(val).toLocaleString('en-IN')) + suffix;
      if (p < 1) requestAnimationFrame(frame);
      else el.textContent = (decimals ? target.toFixed(decimals) : Math.floor(target).toLocaleString('en-IN')) + suffix;
    }
    requestAnimationFrame(frame);
  }

  function initCounters() {
    const nums = $$('.stat__num');
    if (!nums.length) return;

    // Try to hydrate with live stats from the API, then animate on view.
    fetch('/api/stats')
      .then((r) => (r.ok ? r.json() : null))
      .then((stats) => {
        if (!stats) return;
        const map = [stats.studentsEnrolled, stats.universitiesPartnered, stats.placementSuccess, stats.googleRating];
        nums.forEach((el, i) => {
          if (typeof map[i] === 'number') el.dataset.count = map[i];
        });
      })
      .catch(() => {})
      .finally(() => {
        if (prefersReduced || !('IntersectionObserver' in window)) {
          nums.forEach(animateCount);
          return;
        }
        const io = new IntersectionObserver(
          (entries) => {
            entries.forEach((e) => {
              if (e.isIntersecting) { animateCount(e.target); io.unobserve(e.target); }
            });
          },
          { threshold: 0.5 }
        );
        nums.forEach((el) => io.observe(el));
      });
  }

  /* ----------------------------------------------------------------------
     Sticky header + smooth scroll + mobile menu
  ---------------------------------------------------------------------- */
  function initHeader() {
    const header = $('#header');
    const onScroll = () => header.classList.toggle('is-stuck', window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    const toggle = $('#navToggle');
    const menu = $('#mobileMenu');
    toggle.addEventListener('click', () => {
      const open = menu.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
    });
    $$('a', menu).forEach((a) =>
      a.addEventListener('click', () => {
        menu.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
      })
    );

    // Smooth scroll for internal + data-scroll links
    $$('a[href^="#"]').forEach((link) => {
      link.addEventListener('click', (e) => {
        if (link.hasAttribute('data-apply')) return; // handled by the apply modal
        const id = link.getAttribute('href');
        if (id === '#' || id.length < 2) {
          // bare "#" (e.g. the logo): scroll to top without polluting the URL
          e.preventDefault();
          window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
          return;
        }
        const target = document.querySelector(id);
        if (!target) return;
        e.preventDefault();
        const top = target.getBoundingClientRect().top + window.scrollY - 82;
        window.scrollTo({ top, behavior: prefersReduced ? 'auto' : 'smooth' });
      });
    });
  }

  /* ----------------------------------------------------------------------
     Lead form validation + submit
  ---------------------------------------------------------------------- */
  const PHONE_RE = /^[6-9]\d{9}$/;
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function setFieldError(input, message) {
    const field = input.closest('.field');
    if (!field) return;
    field.classList.toggle('has-error', !!message);
    const err = field.querySelector('.field__err');
    if (err) err.textContent = message || '';
  }

  function validateLeadForm(form) {
    let ok = true;
    const els = form.elements;
    const name = els['name'];
    const mobile = els['mobile'];
    const email = els['email'];
    const qualification = els['qualification'];
    const program = els['program'];

    if (!name.value.trim() || name.value.trim().length < 2) { setFieldError(name, 'Please enter your full name.'); ok = false; }
    else setFieldError(name, '');

    if (!PHONE_RE.test(mobile.value.trim())) { setFieldError(mobile, 'Enter a valid 10-digit mobile number.'); ok = false; }
    else setFieldError(mobile, '');

    if (email && email.value.trim() && !EMAIL_RE.test(email.value.trim())) { setFieldError(email, 'Enter a valid email address.'); ok = false; }
    else if (email) setFieldError(email, '');

    if (qualification && !qualification.value) { qualification.closest('.field').classList.add('has-error'); ok = false; }
    else if (qualification) qualification.closest('.field').classList.remove('has-error');

    if (program && !program.value) { program.closest('.field').classList.add('has-error'); ok = false; }
    else if (program) program.closest('.field').classList.remove('has-error');

    return ok;
  }

  async function submitLead(form, btn) {
    const payload = Object.fromEntries(new FormData(form).entries());
    if (btn) btn.classList.add('is-loading');
    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok && data.ok) {
        sessionStorage.setItem('ll_lead_submitted', '1');
        return { ok: true, message: data.message };
      }
      if (res.status === 422 && data.errors) {
        Object.entries(data.errors).forEach(([key, msg]) => {
          const el = form.elements[key];
          if (el) setFieldError(el, msg);
        });
        return { ok: false, message: 'Please fix the highlighted fields.' };
      }
      return { ok: false, message: data.message || 'Something went wrong. Please try again.' };
    } catch (err) {
      return { ok: false, message: 'Network error. Please check your connection.' };
    } finally {
      if (btn) btn.classList.remove('is-loading');
    }
  }

  function initLeadForm() {
    const form = $('#leadForm');
    if (!form) return;

    // digits only for mobile
    const mobile = form.elements['mobile'];
    mobile.addEventListener('input', () => { mobile.value = mobile.value.replace(/\D/g, '').slice(0, 10); });

    // live-clear errors
    $$('input, select', form).forEach((el) =>
      el.addEventListener('input', () => setFieldError(el, ''))
    );

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!validateLeadForm(form)) { toast('Please fix the highlighted fields.', 'error'); return; }
      const btn = $('#leadSubmit');
      const result = await submitLead(form, btn);
      if (result.ok) {
        toast(result.message || 'Thank you! We will contact you shortly.', 'success');
        form.reset();
        showSuccessState(form);
      } else {
        toast(result.message, 'error');
      }
    });
  }

  function showSuccessState(form) {
    const card = form.closest('.lead-card');
    if (!card) return;
    const done = document.createElement('div');
    done.className = 'lead-success';
    done.style.cssText = 'text-align:center;padding:20px 6px;';
    done.innerHTML = `
      <div style="width:72px;height:72px;margin:0 auto 16px;border-radius:50%;background:linear-gradient(135deg,#2ecc71,#15925a);display:grid;place-items:center;box-shadow:0 12px 28px rgba(21,146,90,.35)">
        ${svgIcon('m9 16.2-3.5-3.5L4 14.2 9 19l11-11-1.4-1.4z', 'ico').replace('class="ico"', 'width="34" height="34" fill="#fff"')}
      </div>
      <h2 style="font-size:1.35rem;margin-bottom:8px">Application Received!</h2>
      <p style="color:var(--muted);margin-bottom:18px">Our admissions counsellor will call you shortly. Meanwhile, chat with us instantly.</p>
      <a href="https://wa.me/917037010407?text=Hi%20LearnLith%2C%20I%20just%20applied%20online" target="_blank" rel="noopener" class="btn btn--whatsapp btn--block btn--lg">Chat on WhatsApp</a>`;
    form.style.display = 'none';
    const oldHead = card.querySelector('.lead-card__head');
    if (oldHead) oldHead.style.display = 'none';
    card.appendChild(done);
  }

  /* ----------------------------------------------------------------------
     Exit-intent form (inside modal)
  ---------------------------------------------------------------------- */
  function initExitForm() {
    const form = $('#exitForm');
    if (!form) return;
    const errEl = $('#exitErr');
    const nameEl = form.elements['name'];
    const mobile = form.elements['mobile'];
    mobile.addEventListener('input', () => { mobile.value = mobile.value.replace(/\D/g, '').slice(0, 10); });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errEl.textContent = '';
      if (!nameEl.value.trim() || !PHONE_RE.test(mobile.value.trim())) {
        errEl.textContent = 'Please enter your name and a valid 10-digit mobile number.';
        return;
      }
      const btn = form.querySelector('button[type="submit"]');
      const result = await submitLead(form, btn);
      if (result.ok) {
        closeModal();
        toast('Scholarship reserved! Our team will call you shortly.', 'success');
      } else {
        errEl.textContent = result.message;
      }
    });
  }

  /* ----------------------------------------------------------------------
     EMI calculator
  ---------------------------------------------------------------------- */
  function initEmi() {
    const fees = $('#emiFees');
    const tenure = $('#emiTenure');
    const rate = $('#emiRate');
    if (!fees || !tenure || !rate) return;

    const feesVal = $('#emiFeesVal');
    const tenureVal = $('#emiTenureVal');
    const rateVal = $('#emiRateVal');
    const monthly = $('#emiMonthly');

    function calc() {
      const P = +fees.value;
      const n = +tenure.value;
      const annual = +rate.value;
      let emi;
      if (annual === 0) {
        emi = P / n;
      } else {
        const r = annual / 12 / 100;
        emi = (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
      }
      feesVal.textContent = P.toLocaleString('en-IN');
      tenureVal.textContent = n;
      rateVal.textContent = annual;
      monthly.textContent = Math.round(emi).toLocaleString('en-IN');
    }
    [fees, tenure, rate].forEach((el) => el.addEventListener('input', calc));
    calc();
  }

  /* ----------------------------------------------------------------------
     Scholarship eligibility checker
  ---------------------------------------------------------------------- */
  function initScholarship() {
    const form = $('#scholarshipForm');
    if (!form) return;
    const result = $('#scholarshipResult');
    const percentEl = $('#schPercent');
    const msgEl = $('#schMessage');

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const c = +$('#schCategory').value;
      const s = +$('#schScore').value;
      const p = +$('#schProgram').value;

      if (!c || !s || !p) {
        result.hidden = false;
        percentEl.textContent = '0';
        msgEl.textContent = 'Please answer all three questions to check your eligibility.';
        return;
      }
      const sum = c + s + p;
      const percent = Math.min(30, Math.max(10, Math.round(sum * 0.7)));
      let message;
      if (percent >= 25) message = 'Excellent! You qualify for our top-tier merit scholarship.';
      else if (percent >= 18) message = "Great news! You're eligible for a strong scholarship.";
      else message = 'Good news! You qualify for a welcome scholarship.';

      percentEl.textContent = percent;
      msgEl.textContent = message;
      result.hidden = false;
      result.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'nearest' });
    });
  }

  /* ----------------------------------------------------------------------
     FAQ accordion
  ---------------------------------------------------------------------- */
  function initFaq() {
    $$('.faq__item').forEach((item) => {
      const btn = item.querySelector('.faq__q');
      const ans = item.querySelector('.faq__a');
      btn.addEventListener('click', () => {
        const isOpen = item.classList.contains('is-open');
        // close others
        $$('.faq__item.is-open').forEach((o) => {
          o.classList.remove('is-open');
          o.querySelector('.faq__q').setAttribute('aria-expanded', 'false');
          o.querySelector('.faq__a').style.maxHeight = null;
        });
        if (!isOpen) {
          item.classList.add('is-open');
          btn.setAttribute('aria-expanded', 'true');
          ans.style.maxHeight = ans.scrollHeight + 'px';
        }
      });
    });
  }

  /* ----------------------------------------------------------------------
     Timeline animation
  ---------------------------------------------------------------------- */
  function initTimeline() {
    const timeline = $('#timeline');
    if (!timeline) return;

    // inject the animated fill line
    const fill = document.createElement('span');
    fill.className = 'timeline__line-fill';
    timeline.appendChild(fill);

    const steps = $$('.timeline__step', timeline);

    function run() {
      fill.style.width = '80%';
      steps.forEach((step, i) => {
        setTimeout(() => step.classList.add('is-active'), i * 260);
      });
    }

    if (prefersReduced || !('IntersectionObserver' in window)) {
      steps.forEach((s) => s.classList.add('is-active'));
      fill.style.transition = 'none';
      fill.style.width = '80%';
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => { if (e.isIntersecting) { run(); io.disconnect(); } });
      },
      { threshold: 0.4 }
    );
    io.observe(timeline);
  }

  /* ----------------------------------------------------------------------
     Exit-intent popup
  ---------------------------------------------------------------------- */
  const modal = $('#exitModal');
  function openModal() {
    if (!modal) return;
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }
  function closeModal() {
    if (!modal) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  function initExitIntent() {
    if (!modal) return;
    $$('[data-close-modal]', modal).forEach((el) => el.addEventListener('click', closeModal));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

    const shown = () => sessionStorage.getItem('ll_exit_shown') === '1';
    const submitted = () => sessionStorage.getItem('ll_lead_submitted') === '1';

    function trigger() {
      if (shown() || submitted()) return;
      sessionStorage.setItem('ll_exit_shown', '1');
      openModal();
    }

    // Desktop: mouse leaves viewport from the top
    document.addEventListener('mouseout', (e) => {
      if (!e.relatedTarget && e.clientY <= 0) trigger();
    });

    // Mobile / fallback: fire after 35s of engagement
    setTimeout(() => { if (!shown() && !submitted()) trigger(); }, 35000);
  }

  /* ----------------------------------------------------------------------
     Apply / lead modal — opened by every "Apply Now" / counselling CTA.
     Reuses the shared validateLeadForm() + submitLead() helpers.
  ---------------------------------------------------------------------- */
  function initApplyModal() {
    const modal = $('#applyModal');
    const form = $('#applyForm');
    if (!modal || !form) return;

    const view = modal.querySelector('.apply-view');
    const done = modal.querySelector('.apply-done');

    function openApply(program) {
      form.reset();
      $$('.field.has-error', form).forEach((f) => f.classList.remove('has-error'));
      $$('.field__err', form).forEach((el) => (el.textContent = ''));
      view.hidden = false;
      done.hidden = true;
      if (program) {
        const sel = form.elements['program'];
        if (sel && [...sel.options].some((o) => o.value === program)) sel.value = program;
      }
      modal.classList.add('is-open');
      modal.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      setTimeout(() => { const n = form.elements['name']; if (n) n.focus(); }, 120);
    }
    function closeApply() {
      modal.classList.remove('is-open');
      modal.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
    }

    $$('[data-close-apply]', modal).forEach((el) => el.addEventListener('click', closeApply));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal.classList.contains('is-open')) closeApply();
    });

    // Any CTA tagged data-apply opens the modal (data-program pre-fills the program).
    $$('[data-apply]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        openApply(btn.dataset.program || '');
      });
    });

    const mobile = form.elements['mobile'];
    mobile.addEventListener('input', () => { mobile.value = mobile.value.replace(/\D/g, '').slice(0, 10); });
    $$('input, select', form).forEach((el) => el.addEventListener('input', () => setFieldError(el, '')));

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!validateLeadForm(form)) { toast('Please fix the highlighted fields.', 'error'); return; }
      const result = await submitLead(form, $('#applySubmit'));
      if (result.ok) {
        toast(result.message || 'Thank you! We will contact you shortly.', 'success');
        view.hidden = true;
        done.hidden = false;
      } else {
        toast(result.message, 'error');
      }
    });
  }

  /* ----------------------------------------------------------------------
     Init
  ---------------------------------------------------------------------- */
  function init() {
    // Strip a bare trailing "#" left in the address bar (e.g. from an earlier logo click)
    if (location.hash === '' && location.href.charAt(location.href.length - 1) === '#') {
      history.replaceState(null, '', location.pathname + location.search);
    }

    const yearEl = $('#year');
    if (yearEl) yearEl.textContent = new Date().getFullYear();

    renderPartners();
    renderPrograms();
    initCarousel();
    initHeader();
    initLeadForm();
    initApplyModal();
    initExitForm();
    initEmi();
    initScholarship();
    initFaq();
    initTimeline();
    initExitIntent();
    initReveal();
    initCounters();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
