const catalogueLink = document.querySelector('.site-nav a[href$="#logiciels"]');
if (catalogueLink) {
  const root = new URL('../', document.currentScript.src);
  const items = [
    ['pdfnorris','PDFnorris','icones-dorees/pdfnorris.webp'],
    ['voxcalibur','Voxcalibur','icones-dorees/voxcalibur.webp'],
    ['mandalens','MandaLens','icones-dorees/mandalens.webp'],
    ['gandalfabet','Gandalfabet','icones-dorees/gandalfabet.webp'],
    ['tbi-wan','TBI-Wan','icones-dorees/tbi-wan.webp'],
    ['keygolas','KeyGolas','icones-dorees/keygolas.webp']
  ];
  const group = document.createElement('div');
  group.className = 'software-menu';
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'software-trigger';
  trigger.innerHTML = catalogueLink.innerHTML;
  trigger.setAttribute('aria-controls','software-list');
  const panel = document.createElement('div');
  panel.id = 'software-list';
  for (const [slug, name, icon] of items) {
    const link = document.createElement('a');
    link.href = new URL('logiciels/'+slug+'/index.html',root);
    if (location.protocol !== 'file:') link.href = new URL('./',link.href);
    const logo = new Image(36,36);
    logo.alt = '';
    logo.src = new URL('assets/'+icon,root);
    link.append(logo,name);
    if (document.body.dataset.film === slug) link.setAttribute('aria-current','page');
    panel.append(link);
  }
  catalogueLink.replaceWith(group);
  catalogueLink.textContent = 'Tous les logiciels';
  catalogueLink.className = 'all-software';
  panel.append(catalogueLink);
  group.append(trigger,panel);
  let closeTimer;
  function openMenu(open) {
    clearTimeout(closeTimer);
    panel.hidden = !open;
    trigger.setAttribute('aria-expanded',String(open));
  }
  openMenu(false);
  group.addEventListener('pointerenter',e => {
    if (e.pointerType === 'mouse') openMenu(true);
  });
  group.addEventListener('pointerleave',e => {
    if (e.pointerType === 'mouse' && !panel.contains(document.activeElement)) {
      closeTimer = setTimeout(() => openMenu(false), 180);
    }
  });
  trigger.addEventListener('click',e => {
    openMenu(panel.hidden || (e.detail > 0 && e.pointerType === 'mouse'));
  });
  group.addEventListener('keydown',e => {
    if (e.key === 'Escape') {
      openMenu(false);
      trigger.focus();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      openMenu(true);
      const links = [...panel.children];
      const index = links.indexOf(document.activeElement);
      const next = e.key === 'ArrowDown' ? index+1 : index < 0 ? links.length-1 : index-1;
      links[(next+links.length)%links.length].focus();
    }
  });
  group.addEventListener('focusout',e => {
    if (!group.contains(e.relatedTarget)) openMenu(false);
  });
  document.addEventListener('pointerdown',e => {
    if (!group.contains(e.target)) openMenu(false);
  });
  panel.addEventListener('click',()=>openMenu(false));
}

// Les dossiers locaux ne sont pas servis par GitHub Pages.
if (location.protocol === 'file:') {
  for (const link of document.querySelectorAll('a[href]')) {
    if (link.protocol === 'file:' && link.pathname.endsWith('/')) {
      link.pathname += 'index.html';
    }
  }
}
