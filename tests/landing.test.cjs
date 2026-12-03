const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const script = name => fs.readFileSync(path.join(root, name), 'utf8');

test('plan checkout registers a company and preserves annual pricing and language',()=>{
  const context={window:{},URL,URLSearchParams};vm.createContext(context);
  vm.runInContext(script('assets/js/public-endpoints.js'),context);
  for(const plan of ['basic','pro']) for(const lang of ['es','en']) {
    const url=new URL(context.window.FT_PUBLIC.checkoutUrl('https://app.example/',plan,'year',lang));
    assert.equal(url.hash.split('?')[0],'#/register');
    const query=new URLSearchParams(url.hash.split('?')[1]);
    assert.equal(query.get('account'),'company');assert.equal(query.get('role'),'coordinator');
    assert.equal(query.get('plan'),plan);assert.equal(query.get('period'),'year');assert.equal(query.get('lang'),lang);
  }
  assert.throws(()=>context.window.FT_PUBLIC.checkoutUrl('https://app.example/','enterprise','month','es'));
});

function languageContext({ query = '', saved = null, browser = 'es-PE', hash = '', blockedStorage = false } = {}) {
  const element = { lang: '', getAttribute: () => null };
  const context = { window: {}, URLSearchParams, location: { search: query, hash }, navigator: { language: browser }, console,
    localStorage: { getItem() { if (blockedStorage) throw Error('blocked'); return saved; }, setItem(key, value) { if (blockedStorage) throw Error('blocked'); saved = value; } },
    CustomEvent: function (type, options) { this.type = type; this.detail = options.detail; },
    document: { documentElement: element, getElementById: () => null, querySelectorAll: () => [], querySelector: () => null, dispatchEvent: () => {}, addEventListener: () => {} } };
  vm.createContext(context);
  for (const file of ['i18n/es.js', 'i18n/en.js', 'assets/js/i18n.js']) vm.runInContext(script(file), context);
  return context;
}

test('first visit uses English even in a Spanish browser and with unavailable storage', () => {
  for (const blockedStorage of [false, true]) {
    const context = languageContext({ blockedStorage });
    assert.equal(context.window.FT.lang, 'en');
    assert.equal(context.window.FT.locale, 'en-US');
    assert.equal(context.document.documentElement.lang, 'en-US');
  }
});

test('explicit language overrides saved choice; saved Spanish uses the Latin American locale', () => {
  assert.equal(languageContext({ query: '?lang=en', saved: 'es' }).window.FT.lang, 'en');
  const context = languageContext({ query: '?lang=unsupported', saved: 'es' });
  assert.equal(context.window.FT.lang, 'es');
  assert.equal(context.window.FT.locale, 'es-419');
  assert.equal(context.document.documentElement.lang, 'es-419');
  context.window.FT.setLang('en');
  assert.equal(context.document.documentElement.lang, 'en-US');
});

test('malformed links preserve the selected language and leave switching available', () => {
  const context = languageContext({ query: '?lang=constructor', saved: 'es', hash: '#%E0%A4' });
  assert.equal(context.window.FT.lang, 'es');
  context.window.FT.setLang('toString');
  assert.equal(context.window.FT.lang, 'es');
  context.window.FT.setLang('en');
  assert.equal(context.document.documentElement.lang, 'en-US');
  assert.equal(languageContext({ saved: '__proto__' }).window.FT.lang, 'en');
});

test('translation dictionaries have matching keys and every HTML translation exists', () => {
  const context = languageContext();
  const { en, es } = context.window.FT_I18N;
  assert.deepEqual(Object.keys(en).sort(), Object.keys(es).sort());
  for (const file of ['index.html', 'Terms-and-Condition.html']) {
    for (const match of script(file).matchAll(/data-i18n(?:-placeholder|-aria|-title)?="([^"]+)"/g)) {
      assert.ok(Object.hasOwn(en, match[1]), `${file}: missing ${match[1]}`);
    }
  }
});

test('the demo simulator stays paused off screen after a tab becomes visible', () => {
  const listeners = {};
  let intersection;
  let activeTimers = 0;
  const node = () => ({
    setAttribute() {}, appendChild() {}, addEventListener() {}, classList: { add() {} },
  });
  const document = {
    hidden: false,
    getElementById: node,
    createElementNS: node,
    addEventListener: (event, listener) => { listeners[event] = listener; },
  };
  const IntersectionObserver = function (callback) {
    intersection = callback;
    this.observe = () => {};
  };
  const FT = { t: key => key, num: String };
  const context = {
    document, FT, window: { FT, IntersectionObserver },
    IntersectionObserver,
    setInterval() { activeTimers++; return 1; },
    clearInterval() { activeTimers--; },
  };
  vm.runInNewContext(script('assets/js/hero-sim.js'), context);
  intersection([{ isIntersecting: true }]);
  assert.equal(activeTimers, 1);
  intersection([{ isIntersecting: false }]);
  assert.equal(activeTimers, 0);
  document.hidden = true;
  listeners.visibilitychange();
  document.hidden = false;
  listeners.visibilitychange();
  assert.equal(activeTimers, 0);
  intersection([{ isIntersecting: true }]);
  assert.equal(activeTimers, 1);
});

function videoContext(product, team) {
  const events = {}, created = [];
  let language = 'en';
  const cards = ['product', 'team'].map(kind => {
    const player = { children: [], querySelector: () => player.children[0] || null, appendChild: child => { player.children.push(child); child.closest = () => card; } };
    const button = { hidden: false, addEventListener: (event, callback) => { button[event] = callback; } };
    const link = {};
    const card = { kind, hidden: true, getAttribute: () => kind, querySelector: selector => selector === '.video-player' ? player : selector === '[data-video-play]' ? button : link, player, button, link };
    return card;
  });
  const section = { hidden: true, querySelectorAll: selector => selector === '[data-video]' ? cards : created };
  const context = { URL, window: { FT_CONFIG: { videos: { product: { youtubeUrl: product }, team: { youtubeUrl: team } } }, FT: { t: key => language + ':' + key, get lang() { return language; } } },
    document: { getElementById: () => section, addEventListener: (name, callback) => { events[name] = callback; }, createElement: () => { const iframe = { setAttribute: (name, value) => { iframe[name] = value; }, focus: () => {} }; created.push(iframe); return iframe; } } };
  vm.createContext(context);vm.runInContext(script('assets/js/videos.js'), context);
  return { cards, section, created, changeLanguage: value => { language = value; events['ft:lang'](); } };
}

test('missing or invalid video links show no player or public section', () => {
  for (const value of [null, '', 'javascript:alert(1)', 'http://youtu.be/abcdefghijk', 'https://youtube.com.evil.test/watch?v=abcdefghijk', 'https://user@youtube.com/watch?v=abcdefghijk', 'https://youtu.be/not-a-video-id']) {
    const context = videoContext(value, null);
    assert.equal(context.section.hidden, true);
    assert.equal(context.created.length, 0);
  }
});

test('a published video loads a privacy-domain iframe only after its play button is activated', () => {
  for (const value of ['https://youtu.be/abcdefghijk', 'https://www.youtube.com/watch?v=abcdefghijk', 'https://www.youtube-nocookie.com/embed/abcdefghijk']) {
    const context = videoContext(value, null), card = context.cards[0];
    assert.equal(context.section.hidden, false);
    assert.equal(card.hidden, false);
    assert.equal(context.cards[1].hidden, true);
    assert.equal(context.created.length, 0);
    assert.equal(card.link.href, 'https://www.youtube.com/watch?v=abcdefghijk');
    card.button.click();card.button.click();
    assert.equal(context.created.length, 1);
    assert.equal(context.created[0].src, 'https://www.youtube-nocookie.com/embed/abcdefghijk?hl=en&cc_lang_pref=en');
    assert.equal(context.created[0].loading, 'lazy');
    assert.equal(card.button.hidden, true);
    context.changeLanguage('es');
    assert.equal(context.created[0].title, 'es:videos_product_title');
  }
});

test('starting a video in Spanish requests Spanish player controls and captions when available', () => {
  const context = videoContext('https://youtu.be/abcdefghijk', null);
  context.changeLanguage('es');
  context.cards[0].button.click();
  const player = new URL(context.created[0].src);
  assert.equal(player.searchParams.get('hl'), 'es');
  assert.equal(player.searchParams.get('cc_lang_pref'), 'es');
});

test('the production configuration uses the published product video and the configured commercial contact endpoint', () => {
  const context = { window: {} };vm.createContext(context);vm.runInContext(script('assets/js/config.js'), context);
  assert.equal(context.window.FT_CONFIG.videos.product.youtubeUrl, 'https://www.youtube.com/watch?v=UcrAfD1u2oQ');
  const product = videoContext(context.window.FT_CONFIG.videos.product.youtubeUrl, null);
  assert.equal(product.section.hidden, false);
  assert.equal(product.created.length, 0);
  product.cards[0].button.click();
  assert.equal(product.created[0].src, 'https://www.youtube-nocookie.com/embed/UcrAfD1u2oQ?hl=en&cc_lang_pref=en');
  assert.equal(new URL(context.window.FT_CONFIG.videos.product.streamUrl).hostname, 'upcedupe-my.sharepoint.com');
  assert.equal(context.window.FT_CONFIG.videos.team.youtubeUrl, 'https://www.youtube.com/watch?v=jszhDuml0hE');
  assert.equal(context.window.FT_CONFIG.contactEndpoint, 'https://friotrack-api-bce6db1b.azurewebsites.net/api/commercial-contacts');
});

test('public endpoint validation accepts HTTPS services and local development only', () => {
  const context = { window: {}, URL };
  vm.createContext(context);
  vm.runInContext(script('assets/js/public-endpoints.js'), context);
  const endpoint = context.window.FT_PUBLIC.httpsEndpoint;
  assert.equal(endpoint('https://api.example.test/contact'), 'https://api.example.test/contact');
  assert.equal(endpoint('http://localhost:5080/api/commercial-contacts'), 'http://localhost:5080/api/commercial-contacts');
  for (const value of [null, '', 'javascript:alert(1)', 'http://api.example.test/contact', 'https://user:pass@api.example.test/contact', 'https://api.example.test:8443/contact']) assert.equal(endpoint(value), null);
});
