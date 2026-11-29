/* Keep public configuration from accidentally turning into a script or credential URL. */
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

  window.FT_PUBLIC = Object.freeze({ httpsEndpoint: httpsEndpoint });
})();
