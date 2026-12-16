// The visitor's say on Google Analytics (docs/WEBSITE.md, "Analytics and consent").
//
// Nothing is asked of Google, and no cookie is set, until the visitor presses Accept. Decline is as
// easy as Accept, and "Cookie settings" ([data-cookie-settings]) changes the answer at any time.
// The homepage asks and measures (data-measure on its script tag). The privacy policy only offers
// the settings: Dusty opens it from the headset, and reading it is never measured.
(() => {
  const CONTAINER = 'GTM-WFPV2GW4';
  const STREAM = 'G-1Q0YM4QWNQ'; // the Google Analytics stream the container reports to
  const KEY = 'dusty-analytics';
  const ASK_AGAIN = 365 * 24 * 3600 * 1000; // a year, then the answer is asked for again
  const script = document.currentScript;
  const measure = script.hasAttribute('data-measure');
  let loaded = false;

  const read = () => {
    try {
      const a = JSON.parse(localStorage.getItem(KEY));
      return a && Date.now() - a.at < ASK_AGAIN && (a.say === 'yes' || a.say === 'no') ? a.say : null;
    } catch { return null; }
  };
  const write = (say) => { try { localStorage.setItem(KEY, JSON.stringify({ say, at: Date.now() })); } catch {} };

  function load() {
    if (!measure || loaded) return;
    loaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    // Counting visits only: everything for ads stays off, whatever the container asks for.
    window.gtag('consent', 'default', {
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    });
    window.gtag('js', new Date());
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtm.js?id=${CONTAINER}`;
    document.head.append(s);
  }

  // Google Analytics' cookies (_ga, _ga_…) sit on the widest domain the browser let it use.
  function clearCookies() {
    const parts = location.hostname.split('.');
    const domains = ['', ...parts.map((_, i) => `; domain=.${parts.slice(i).join('.')}`)];
    for (const c of document.cookie.split(';')) {
      const name = c.split('=')[0].trim();
      if (!/^_ga(_|$)/.test(name)) continue;
      for (const d of domains) document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${d}`;
    }
  }

  const css = `
  .consent {
    position: fixed; z-index: 45; left: max(14px, env(safe-area-inset-left)); bottom: max(14px, env(safe-area-inset-bottom));
    box-sizing: border-box; width: min(400px, 100vw - 28px); padding: 18px 20px 20px; border-radius: 26px;
    font: 400 1rem/1.45 var(--font); color: var(--text); text-align: left;
    background: linear-gradient(180deg, #fff, #e8f4ff);
    box-shadow: 0 20px 44px -18px rgb(13 78 166 / .6), inset 0 1px 1px #fff;
  }
  .consent::before {
    content: ""; position: absolute; inset: 0; border-radius: inherit; padding: 1.6px; background: var(--film);
    -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor;
    mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0); pointer-events: none;
  }
  .consent[hidden] { display: none; }
  .consent:focus { outline: none; }
  .consent h2 { margin: 0 0 4px; padding: 0; border: 0; font: 600 1.15rem/1.25 var(--font); color: var(--ink); }
  .consent p { margin: 0 0 14px; }
  .consent a { color: var(--link); }
  .consent .consent-buttons { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .consent button {
    min-height: 46px; padding: 0 1em; border: 1.6px solid #1670dc; border-radius: 999px; cursor: pointer;
    font: 600 1rem/1.1 var(--font); color: #0f4f9e; background: linear-gradient(180deg, #fff, #dceeff);
    -webkit-tap-highlight-color: transparent; touch-action: manipulation;
  }
  .consent button:hover { background: linear-gradient(180deg, #fff, #c9e4ff); }
  .consent button:focus-visible { outline: 3px solid #035dc7; outline-offset: 3px; }
  @media (max-height: 480px) { .consent { width: min(560px, 100vw - 28px); padding: 12px 18px 14px; } .consent p { margin-bottom: 10px; } }
  @media print { .consent { display: none; } }`;

  let card = null, opener = null;
  function show(from) {
    opener = from || null;
    if (!card) {
      const style = document.createElement('style');
      style.textContent = css;
      document.head.append(style);
      card = document.createElement('section');
      card.className = 'consent';
      card.tabIndex = -1;
      card.setAttribute('aria-labelledby', 'consent-title');
      card.innerHTML = `
        <h2 id="consent-title">Can we count your visit?</h2>
        <p><span class="consent-now"></span>With your OK, Google Analytics cookies show us how people find and use our homepage.
          No ads. <a href="${measure ? 'privacy/#website' : '#website'}">Privacy policy</a></p>
        <div class="consent-buttons"><button type="button" data-say="no">Decline</button><button type="button" data-say="yes">Accept</button></div>`;
      card.addEventListener('click', (e) => {
        const b = e.target.closest('[data-say]');
        if (b) answer(b.dataset.say);
      });
      document.body.append(card);
    }
    const now = read();
    card.querySelector('.consent-now').textContent = now === 'yes' ? 'You accepted. ' : now === 'no' ? 'You declined. ' : '';
    card.hidden = false;
    if (from) card.focus();
  }

  function answer(say) {
    write(say);
    card.hidden = true;
    if (opener) opener.focus();
    if (say === 'yes') { load(); return; }
    if (loaded) {
      window[`ga-disable-${STREAM}`] = true;
      window.gtag('consent', 'update', { analytics_storage: 'denied' });
    }
    clearCookies();
    if (loaded) location.reload(); // a fresh page, with nothing of Google's running
  }

  document.querySelectorAll('[data-cookie-settings]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); show(a); }));

  // Declined in another tab (the privacy policy's, say): stop here too.
  addEventListener('storage', (e) => { if (e.key === KEY && loaded && read() !== 'yes') { clearCookies(); location.reload(); } });

  const say = read();
  if (say === 'yes') load();
  else {
    clearCookies();
    // A browser that sends Global Privacy Control has answered already: no.
    if (!say && measure && !navigator.globalPrivacyControl) show();
  }
})();
