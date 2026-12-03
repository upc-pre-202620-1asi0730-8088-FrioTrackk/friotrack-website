(function () {
  'use strict';

  function httpsEndpoint(value) {
    if (typeof value !== 'string' || !value.trim()) return null;
    try {
      var url = new URL(value.trim());
      var local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
      if (url.username || url.password || (!local && url.port) || (!local && url.protocol !== 'https:') || (local && !['http:', 'https:'].includes(url.protocol))) return null;
      return url.href;
    } catch (error) {
      return null;
    }
  }

  function checkoutUrl(applicationUrl,plan,period,language) {
    if (!['basic','pro'].includes(plan)) throw new Error('Invalid plan');
    var base = httpsEndpoint(applicationUrl);
    if (!base) throw new Error('Invalid application URL');
    var url = new URL(base);
    url.hash = '/register?' + new URLSearchParams({account:'company',role:'coordinator',plan:plan,period:period==='year'?'year':'month',lang:language==='es'?'es':'en'});
    return url.href;
  }
  window.FT_PUBLIC = Object.freeze({ httpsEndpoint: httpsEndpoint, checkoutUrl: checkoutUrl });
})();
