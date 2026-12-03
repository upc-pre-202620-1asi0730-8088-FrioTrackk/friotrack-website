/* FríoTrack — interactividad de la landing page.
   Requiere assets/js/i18n.js (window.FT) cargado antes. */
(function () {
  'use strict';

  /* ---------- Configuración editable ---------- */
  // Precios referenciales en soles (PEN). Anual = 10 meses (2 meses gratis).
  var PLANS = window.FT_CONFIG.plans;
  var CONTACT_ENDPOINT = window.FT_PUBLIC.httpsEndpoint(window.FT_CONFIG.contactEndpoint);

  var FT = window.FT;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- 1. Menú móvil ---------- */
  var burger = $('hamburgerBtn');
  var menu = $('mobileMenu');

  var header = $('siteHeader');

  function setMenu(open) {
    menu.classList.toggle('open', open);
    if (header) header.classList.toggle('menu-open', open);
    burger.classList.toggle('active', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', FT.t(open ? 'menu_close' : 'menu_open'));
  }
  burger.addEventListener('click', function () { setMenu(!menu.classList.contains('open')); });
  menu.querySelectorAll('nav a').forEach(function (a) {
    a.addEventListener('click', function () { setMenu(false); });
  });
  document.addEventListener('ft:lang', function () {
    burger.setAttribute('aria-label', FT.t(menu.classList.contains('open') ? 'menu_close' : 'menu_open'));
  });

  /* ---------- 2. Modal de acceso / registro ---------- */
  var modal = $('authModal');
  var authTitle = $('modalTitle');
  var isLogin = true;
  var lastFocus = null;

  function renderAuth() {
    authTitle.setAttribute('data-i18n', isLogin ? 'auth_login_title' : 'auth_register_title');
    authTitle.textContent = FT.t(authTitle.getAttribute('data-i18n'));
    $('loginOptions').hidden = !isLogin;
    $('registerOptions').hidden = isLogin;
    document.querySelectorAll('[data-app-route]').forEach(function (link) {
      var url = new URL(window.FT_CONFIG.applicationUrl);
      var query = new URLSearchParams({ role: link.dataset.appRole, lang: FT.lang });
      if (link.dataset.appRoute === 'register' && link.dataset.appRole === 'coordinator') query.set('account','company');
      url.hash = '/' + link.dataset.appRoute + '?' + query.toString();
      link.href = url.href;
    });
  }

  function openModal(mode) {
    isLogin = mode === 'login';
    var trigger = document.activeElement;
    lastFocus = menu.classList.contains('open') && menu.contains(trigger) ? burger : trigger;
    setMenu(false);
    renderAuth();
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    modal.querySelector(isLogin ? '#loginOptions a' : '#registerOptions a').focus();
  }
  function closeModal() {
    modal.hidden = true;
    document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  $('btnLogin').addEventListener('click', function () { openModal('login'); });
  $('btnRegister').addEventListener('click', function () { openModal('register'); });
  document.querySelectorAll('.action-register').forEach(function (b) {
    b.addEventListener('click', function () {
      var plan = b.closest('[data-plan]')?.dataset.plan;
      if (plan === 'basic' || plan === 'pro') {
        window.location.assign(window.FT_PUBLIC.checkoutUrl(window.FT_CONFIG.applicationUrl,plan,annual?'year':'month',FT.lang));
      } else openModal('register');
    });
  });
  $('closeModal').addEventListener('click', closeModal);
  modal.addEventListener('mousedown', function (e) { if (e.target === modal) closeModal(); });
  $('accessContact').addEventListener('click', closeModal);
  document.addEventListener('ft:lang', renderAuth);
  renderAuth();

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (!modal.hidden) closeModal();
      else if (menu.classList.contains('open')) { setMenu(false); burger.focus(); }
    }
    // Trampa de foco dentro del modal
    if (e.key === 'Tab' && !modal.hidden) {
      var f = modal.querySelectorAll('button, a[href], input, select, textarea');
      var vis = Array.prototype.filter.call(f, function (n) { return n.offsetParent !== null; });
      if (!vis.length) return;
      var first = vis[0], last = vis[vis.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* ---------- 3. Teléfonos: solo dígitos y "+" inicial ---------- */
  document.querySelectorAll('input[type="tel"]').forEach(function (input) {
    input.addEventListener('input', function () {
      this.value = this.value.replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '');
    });
  });

  /* ---------- 4. Pestañas "Para quién" ---------- */
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.tabs [role="tab"]'));
  function selectTab(tab) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      $(t.getAttribute('aria-controls')).hidden = !on;
    });
  }
  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { selectTab(tab); });
    tab.addEventListener('keydown', function (e) {
      var next = null;
      if (e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
      if (e.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
      if (e.key === 'Home') next = tabs[0];
      if (e.key === 'End') next = tabs[tabs.length - 1];
      if (next) { e.preventDefault(); selectTab(next); next.focus(); }
    });
  });

  /* ---------- 5. Corredores ---------- */
  var routeBtns = document.querySelectorAll('.corridor-btn');
  var routePaths = document.querySelectorAll('.route');
  var nodes = document.querySelectorAll('.node');
  var dot = $('truckDot');
  var motion = $('truckMotion');
  var mpath = $('truckPath');
  var currentRoute = 'lib';

  function selectRoute(r) {
    currentRoute = r;
    routeBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.route === r)); });
    routePaths.forEach(function (p) { p.classList.toggle('active', p.id === 'route-' + r); });
    nodes.forEach(function (n) { n.classList.toggle('active', n.dataset.route === r); });
    $('corridorGoods').textContent = FT.t('c_' + r + '_goods');
    if (!reduceMotion && motion && motion.beginElement) {
      mpath.setAttribute('href', '#route-' + r);
      dot.setAttribute('opacity', '1');
      motion.beginElement();
    }
  }
  routeBtns.forEach(function (b) { b.addEventListener('click', function () { selectRoute(b.dataset.route); }); });
  nodes.forEach(function (n) { n.addEventListener('click', function () { selectRoute(n.dataset.route); }); });
  document.addEventListener('ft:lang', function () { $('corridorGoods').textContent = FT.t('c_' + currentRoute + '_goods'); });
  selectRoute(currentRoute);

  /* ---------- 6. Planes: mensual / anual ---------- */
  var annual = false;
  var bMonthly = $('billMonthly');
  var bAnnual = $('billAnnual');

  function renderPricing() {
    bMonthly.setAttribute('aria-pressed', String(!annual));
    bAnnual.setAttribute('aria-pressed', String(annual));
    Object.keys(PLANS).forEach(function (key) {
      var card = document.querySelector('.plan[data-plan="' + key + '"]');
      var amount = annual ? PLANS[key] * 10 : PLANS[key];
      card.querySelector('[data-price]').textContent = 'S/ ' + FT.num(amount, 0);
      card.querySelector('[data-price-unit]').textContent = FT.t(annual ? 'per_year' : 'per_month');
    });
  }
  bMonthly.addEventListener('click', function () { annual = false; renderPricing(); });
  bAnnual.addEventListener('click', function () { annual = true; renderPricing(); });
  document.addEventListener('ft:lang', renderPricing);
  renderPricing();

  /* ---------- 7. Formulario de contacto ---------- */
  var form = $('contactForm');
  var success = $('contactSuccess');
  var contactError = $('contactError');
  var submitButton = form.querySelector('[type="submit"]');
  var contactResultTitle = $('contactResultTitle');
  contactResultTitle.tabIndex = -1;
  var lastContactName = '';
  var sending = false;
  $('contactNotice').hidden = !!CONTACT_ENDPOINT;

  function renderContactResult() {
    contactResultTitle.setAttribute('data-i18n', CONTACT_ENDPOINT ? 'f_ok_title' : 'f_demo_title');
    contactResultTitle.textContent = FT.t(CONTACT_ENDPOINT ? 'f_ok_title' : 'f_demo_title');
    $('contactSuccessMsg').textContent = FT.t(CONTACT_ENDPOINT ? 'f_ok_msg' : 'f_demo_msg', { name: lastContactName });
  }
  document.addEventListener('ft:lang', renderContactResult);

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (sending) return;
    contactError.hidden = true;
    form.classList.add('was-validated');
    form.elements.name.value = form.elements.name.value.trim();
    form.elements.company.value = form.elements.company.value.trim();
    if (!form.checkValidity()) { form.reportValidity(); return; }

    var payload = {};
    new FormData(form).forEach(function (v, k) { payload[k] = v; });
    payload.consent = form.elements.consent.checked;

    var done = function () {
      lastContactName = payload.name.trim().split(/\s+/)[0];
      renderContactResult();
      $('contactDemo').hidden = !!CONTACT_ENDPOINT;
      form.hidden = true;
      success.hidden = false;
      contactResultTitle.focus();
    };

    if (CONTACT_ENDPOINT) {
      sending = true;
      submitButton.disabled = true;
      form.setAttribute('aria-busy', 'true');
      fetch(CONTACT_ENDPOINT, {
        method: 'POST',
        credentials: 'omit',
        headers: { 'Accept': 'application/json', 'Accept-Language': FT.locale, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).then(async function (response) {
        if (response.status !== 202 || !(response.headers.get('content-type') || '').includes('application/json')) throw new Error('contact-rejected');
        var result = await response.json();
        if (typeof result.message !== 'string' || !result.message.trim()) throw new Error('contact-rejected');
        done();
      }).catch(function () {
        contactError.hidden = false;
      }).finally(function () {
        sending = false;
        submitButton.disabled = false;
        form.removeAttribute('aria-busy');
        if (!contactError.hidden && document.activeElement === document.body) submitButton.focus();
      });
    } else {
      done();
    }
  });
  $('contactAgain').addEventListener('click', function () {
    form.reset();
    form.classList.remove('was-validated');
    form.hidden = false;
    success.hidden = true;
    form.elements.name.focus();
  });
})();
