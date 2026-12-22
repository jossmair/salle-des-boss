/* La Salle des Boss : mesure d'audience facultative.
   L'unique destination de collecte est le compte GoatCounter du site.
   API pixel officielle : https://www.goatcounter.com/help/pixel
   Aucun script tiers, aucune URL complète, aucun contenu de document, aucun identifiant publicitaire. */
(() => {
  'use strict';
  const base = '/salle-des-boss/';
  const endpoint = 'https://salle-des-boss.goatcounter.com/count';
  const choiceKey = 'salle-des-boss:statistiques:v1';
  const maxAge = 180 * 24 * 60 * 60 * 1000;
  const storeIds = {
    '9NG9JCPKX2MD': 'pdfnorris',
    '9NH8XXKQ83ZV': 'voxcalibur',
    '9N10LXW58KB9': 'mandalens',
    '9PBLJCKCP3HD': 'keygolas',
    '9NM1B5WZCTDC': 'tbi-wan',
    '9PJD1FBFRGT8': 'gandalfabet'
  };
  const names = { pdfnorris:'PDFnorris', voxcalibur:'Voxcalibur', mandalens:'MandaLens', gandalfabet:'Gandalfabet', 'tbi-wan':'TBI-Wan', keygolas:'KeyGolas' };
  const pageTitles = {
    '/':'Accueil', '/a-propos/':'À propos et contact',
    ...Object.fromEntries(Object.entries(names).map(([id,name]) => ['/logiciels/' + id + '/', name]))
  };
  if (location.hostname !== 'jossmair.github.io' || !location.pathname.startsWith(base)) return;
  const currentPath = '/' + location.pathname.slice(base.length).replace(/index\.html$/, '').replace(/^\/+/, '');
  const pagePath = currentPath.endsWith('/') ? currentPath : currentPath + '/';
  if (!(pagePath in pageTitles)) return;
  const privacySignal = navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' || window.doNotTrack === '1';
  let choice = null;
  try {
    const saved = JSON.parse(localStorage.getItem(choiceKey));
    if (saved && ['oui','non'].includes(saved.value) && Number.isFinite(saved.time) && Date.now() >= saved.time && Date.now() - saved.time < maxAge) {
      choice = saved.value;
    }
  } catch (_) { /* Navigateur sans stockage local : aucun suivi sans choix. */ }
  let countedView = false;
  function canSend() {
    return choice === 'oui' && !privacySignal && window.top === window.self &&
      !navigator.webdriver && document.visibilityState !== 'prerender';
  }
  function request(path,title,event=false) {
    if (!canSend()) return;
    const url = new URL(endpoint);
    url.searchParams.set('p',path);
    url.searchParams.set('t',title);
    if (event) { url.searchParams.set('e','1'); url.searchParams.set('ns','1'); }
    // Aléa par requête exclusivement pour empêcher la mise en cache ; pas d'identifiant de visiteur.
    url.searchParams.set('rnd',Math.random().toString(36).slice(2,10));
    // GET documenté : keepalive permet au clic de partir même si le lien quitte immédiatement la page.
    void fetch(url.href,{method:'GET',mode:'no-cors',credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,cache:'no-store'}).catch(() => {});
  }
  function view() {
    if (countedView || !canSend() || document.visibilityState !== 'visible') return;
    countedView = true;
    request(pagePath,pageTitles[pagePath]);
  }
  function classify(href) {
    let url;
    try { url = new URL(href,location.href); } catch (_) { return null; }
    if (url.protocol !== 'https:') return null;
    if (url.hostname === 'apps.microsoft.com') {
      const match = url.pathname.match(/^\/detail\/([^/]+)\/?$/i);
      const id = match && storeIds[match[1].toUpperCase()];
      if (id) return {path:'store-' + id,title:names[id] + ' · Microsoft Store'};
      return null;
    }
    if (url.hostname !== 'github.com') return null;
    const m = url.pathname.match(/^\/jossmair\/([^/]+)\/releases\/(.+)$/i);
    if (!m) return null;
    const id = m[1].toLowerCase();
    if (!(id in names)) return null;
    const rest = m[2];
    if (/^(?:latest|tag\/[^/]+)\/?$/i.test(rest)) return {path:'versions-' + id,title:names[id] + ' · Versions GitHub'};
    if (!/^(?:download\/[^/]+\/|latest\/download\/)/i.test(rest)) return null;
    const file = rest.split('/').pop().toLowerCase();
    if (!/\.(?:zip|exe|msix|msi|msixbundle|appx|appxbundle|7z)$/i.test(file)) return null;
    const kind = /portable/.test(file) ? 'portable' : /setup|installateur|installation|installer|\.exe$|\.msi$|\.msix(?:bundle)?$/.test(file) ? 'installation' : 'archive';
    return {path:'download-' + id + '-' + kind,title:names[id] + ' · ' + (kind === 'portable' ? 'Portable' : kind === 'installation' ? 'Installation' : 'Archive Windows')};
  }
  // Delegation : capte aussi les liens des fenêtres de téléchargement de l'accueil.
  function click(event) {
    if (!canSend() || (event.type === 'auxclick' ? event.button !== 1 : event.button !== 0)) return;
    const anchor = event.target instanceof Element && event.target.closest('a[href]');
    if (!anchor) return;
    const data = classify(anchor.href);
    if (data) request(data.path,data.title,true);
  }
  document.addEventListener('click',click,{capture:true,passive:true});
  document.addEventListener('auxclick',click,{capture:true,passive:true});
  document.addEventListener('visibilitychange',view);

  const panel = document.createElement('aside');
  panel.className = 'boss-analytics-panel';
  panel.id = 'boss-analytics-choice';
  panel.setAttribute('aria-labelledby','boss-analytics-heading');
  panel.hidden = true;
  panel.innerHTML = `
    <h2 id="boss-analytics-heading">Statistiques du site</h2>
    <p>Pour savoir quels logiciels vous intéressent, vous pouvez autoriser la mesure des visites et des clics de téléchargement.</p>
    <p class="boss-analytics-note">GoatCounter, sans cookies de suivi. Votre choix est libre et ne bloque aucun téléchargement.</p>
    <details><summary>Confidentialité</summary>
      <p>Les statistiques servent uniquement à améliorer La Salle des Boss. Seuls la page consultée ou le type de lien cliqué sont envoyés ; pas de texte saisi, de fichier, ni de paramètres d'URL. Selon sa politique, GoatCounter traite temporairement l'adresse IP et les informations du navigateur et conserve des statistiques agrégées par défaut. Les données sont hébergées dans l'Union européenne.</p>
      <p>Votre choix est conservé sur cet appareil pendant six mois. Vous pouvez le modifier ici à tout moment. <a href="https://www.goatcounter.com/help/privacy" target="_blank" rel="noopener noreferrer">Politique de GoatCounter</a> · <a href="mailto:mear.josselin@gmail.com">Contacter l'éditeur</a>.</p>
    </details>
    <p class="boss-analytics-signal" hidden>Votre navigateur a demandé de ne pas être suivi. Ce choix est respecté.</p>
    <div class="boss-analytics-actions">
      <button type="button" data-choice="non">Refuser</button>
      <button type="button" data-choice="oui">Autoriser</button>
    </div>`;
  document.body.append(panel);
  const preference = document.querySelectorAll('[data-analytics-preferences]');
  const allow = panel.querySelector('[data-choice="oui"]');
  const deny = panel.querySelector('[data-choice="non"]');
  const signal = panel.querySelector('.boss-analytics-signal');
  let opener = null;
  function refresh() {
    signal.hidden = !privacySignal;
    allow.disabled = privacySignal;
    for (const button of preference) {
      button.hidden = false;
      button.setAttribute('aria-expanded',String(!panel.hidden));
    }
  }
  function select(value) {
    if (value === 'oui' && privacySignal) return;
    choice = value;
    try { localStorage.setItem(choiceKey, JSON.stringify({value,time:Date.now()})); } catch (_) {}
    panel.hidden = true;
    refresh();
    view();
    if (opener) { opener.focus(); opener = null; }
  }
  deny.addEventListener('click',() => select('non'));
  allow.addEventListener('click',() => select('oui'));
  for (const button of preference) {
    button.addEventListener('click', () => {
      opener = button;
      panel.hidden = !panel.hidden;
      refresh();
      if (!panel.hidden) deny.focus();
    });
  }
  panel.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      panel.hidden = true;
      refresh();
      if (opener) { opener.focus(); opener = null; }
    }
  });
  // Une révocation dans un autre onglet prend aussi effet sur cette page.
  window.addEventListener('storage', (event) => {
    if (event.key !== choiceKey && event.key !== null) return;
    choice = null;
    try {
      const saved = JSON.parse(localStorage.getItem(choiceKey));
      if (saved && ['oui','non'].includes(saved.value) && Number.isFinite(saved.time) && Date.now() >= saved.time && Date.now() - saved.time < maxAge) choice = saved.value;
    } catch (_) {}
    panel.hidden = choice !== null || privacySignal;
    refresh();
    view();
  });
  // Aucun appel externe avant consentement. Les signaux explicites de confidentialité priment.
  panel.hidden = choice !== null || privacySignal;
  refresh();
  view();
})();
