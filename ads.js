'use strict';

(function (root) {
  function validPublisher(client) {
    return /^ca-pub-\d{16}$/.test(String(client || '').trim());
  }

  function validSlot(slot) {
    return /^\d{8,20}$/.test(String(slot || '').trim());
  }

  function initializeAds(config, doc, win) {
    doc = doc || root.document;
    win = win || root;
    if (!doc || !win || !validPublisher(config && config.client)) return 0;

    const slots = config.slots || {};
    const configured = Object.entries(slots).filter(([, slot]) => validSlot(slot));
    if (!configured.length) return 0;

    if (!doc.querySelector('script[data-rigcheck-ads-loader]')) {
      const script = doc.createElement('script');
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.dataset.rigcheckAdsLoader = 'true';
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(config.client.trim())}`;
      doc.head.appendChild(script);
    }

    win.adsbygoogle = win.adsbygoogle || [];
    let activated = 0;
    for (const [name, slot] of configured) {
      const container = doc.querySelector(`[data-rigcheck-ad-slot="${name}"]`);
      if (!container || container.dataset.rigcheckActivated === 'true') continue;
      const ad = doc.createElement('ins');
      ad.className = 'adsbygoogle';
      ad.style.display = 'block';
      ad.dataset.adClient = config.client.trim();
      ad.dataset.adSlot = String(slot).trim();
      ad.dataset.adFormat = 'auto';
      ad.dataset.fullWidthResponsive = 'true';
      container.appendChild(ad);
      container.hidden = false;
      container.dataset.rigcheckActivated = 'true';
      win.adsbygoogle.push({});
      activated += 1;
    }
    return activated;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { validPublisher, validSlot, initializeAds };
  }
  if (root && root.document) initializeAds(root.RIGCHECK_ADS || {}, root.document, root);
})(typeof window !== 'undefined' ? window : globalThis);
