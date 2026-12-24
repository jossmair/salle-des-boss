const viewer = document.querySelector(".capture-viewer");

if (viewer?.showModal) {
  const title = viewer.querySelector("#viewer-title");
  const stage = viewer.querySelector(".cv-stage");
  const preview = stage.querySelector("img");
  const error = stage.querySelector(".cv-error");
  const closeButton = viewer.querySelector(".cv-close");
  const zoom = viewer.querySelector(".cv-zoom");
  const footer = viewer.querySelector(".cv-footer");
  const navigation = viewer.querySelector(".cv-navigation");
  const count = viewer.querySelector(".cv-count");
  const links = [...document.querySelectorAll("a.capture, a[data-capture]")];
  const gallerySelector = "[data-carousel], .keygolas-capture-grid";
  let homeGalleries = {};
  try {
    const data = document.querySelector("#home-gallery-data");
    if (data) homeGalleries = JSON.parse(data.textContent);
  } catch {
    // The clicked capture remains available even if gallery metadata is missing.
  }

  function captureRecord(link) {
    const image = link.querySelector("img");
    return {
      href: link.href,
      alt: image?.alt || "",
      title: link.dataset.viewerTitle
        || link.closest(".card")?.querySelector("h3")?.textContent?.trim()
        || link.getAttribute("aria-label")?.replace(/^Agrandir\s*:\s*/, "")
        || image?.alt || "Aperçu",
    };
  }

  function galleryFor(link) {
    const card = link.closest(".cards .card[id]");
    if (card) {
      const current = captureRecord(link);
      const name = card.querySelector("h3")?.textContent?.trim() || current.title;
      const entries = homeGalleries[card.id];
      if (!Array.isArray(entries) || !entries.length) return {entries: [current], index: 0};
      const items = entries.map(item => ({
        href: new URL(item.href, document.baseURI).href,
        alt: item.alt,
        title: name + " · " + item.title,
      }));
      const index = items.findIndex(item => item.href === current.href);
      // Start on the enlarged cover capture, then show all the other
      // captures of this software in their fiche order.
      if (index >= 0) return {entries: [items[index], ...items.filter((_, i) => i !== index)], index: 0};
      return {entries: [current, ...items], index: 0};
    }
    const group = link.closest(gallerySelector);
    const members = group ? links.filter(item => item.closest(gallerySelector) === group) : [link];
    return {entries: members.map(captureRecord), index: members.indexOf(link)};
  }
  let gallery = [];
  let active = 0;
  let opener;
  let zoomed = false;
  let drag;
  let touchStart;

  function setZoom(on) {
    zoomed = on;
    if (on) {
      // In fit mode the element fills the frame, but its pixels are letterboxed.
      const fittedWidth = Math.min(preview.naturalWidth, stage.clientWidth,
        stage.clientHeight * preview.naturalWidth / preview.naturalHeight);
      stage.style.setProperty("--cv-zoom-width", Math.ceil(Math.max(preview.naturalWidth, fittedWidth * 2)) + "px");
      stage.tabIndex = 0;
    } else {
      stage.removeAttribute("tabindex");
      stage.style.removeProperty("--cv-zoom-width");
      drag = null;
    }
    stage.classList.toggle("is-zoomed", on);
    zoom.setAttribute("aria-pressed", String(on));
    zoom.title = on ? "Revenir à l’image entière" : "Zoomer";
    footer.hidden = gallery.length < 2 && !on;
    footer.querySelector(".cv-hint").hidden = !on;
    stage.scrollTo(on ? (stage.scrollWidth - stage.clientWidth) / 2 : 0,
                   on ? (stage.scrollHeight - stage.clientHeight) / 2 : 0);
  }

  function show(index) {
    active = (index + gallery.length) % gallery.length;
    const capture = gallery[active];
    title.textContent = capture.title;
    navigation.hidden = gallery.length < 2;
    count.textContent = `${active + 1} / ${gallery.length}`;
    setZoom(false);
    error.hidden = true;
    preview.hidden = true;
    zoom.disabled = true;
    preview.alt = capture.alt;
    preview.src = capture.href;
    if (preview.complete && preview.naturalWidth) {
      preview.hidden = false;
      zoom.disabled = false;
    }
  }

  preview.addEventListener("load", () => {
    error.hidden = true;
    preview.hidden = false;
    zoom.disabled = false;
  });
  preview.addEventListener("error", () => {
    preview.hidden = true;
    zoom.disabled = true;
    error.hidden = false;
  });

  for (const link of links) {
    link.setAttribute("aria-haspopup", "dialog");
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || viewer.open) return;
      event.preventDefault();
      opener = link;
      const selection = galleryFor(link);
      gallery = selection.entries;
      show(selection.index);
      viewer.showModal();
    });
  }

  closeButton.addEventListener("click", () => viewer.close());
  viewer.addEventListener("click", event => {
    if (event.target !== viewer) return;
    const rect = viewer.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) viewer.close();
  });
  viewer.addEventListener("close", () => opener?.focus({preventScroll: true}));
  zoom.addEventListener("click", () => setZoom(!zoomed));
  viewer.querySelector(".cv-prev").addEventListener("click", () => show(active - 1));
  viewer.querySelector(".cv-next").addEventListener("click", () => show(active + 1));
  viewer.addEventListener("keydown", event => {
    if (zoomed || gallery.length < 2 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    show(active + (event.key === "ArrowRight" ? 1 : -1));
  });

  stage.addEventListener("touchstart", event => {
    if (zoomed || gallery.length < 2 || event.touches.length !== 1) {
      touchStart = null;
      return;
    }
    const {clientX: x, clientY: y} = event.touches[0];
    touchStart = {x, y};
  }, {passive: true});
  stage.addEventListener("touchend", event => {
    if (zoomed || !touchStart || event.touches.length) {
      touchStart = null;
      return;
    }
    const {clientX, clientY} = event.changedTouches[0];
    const dx = clientX - touchStart.x;
    const dy = clientY - touchStart.y;
    touchStart = null;
    if (Math.abs(dx) >= 44 && Math.abs(dx) >= 1.5 * Math.abs(dy)) {
      show(active + (dx < 0 ? 1 : -1));
    }
  }, {passive: true});
  stage.addEventListener("touchcancel", () => { touchStart = null; });

  // Preserve native touch panning and add mouse drag for desktop zoom.
  preview.draggable = false;
  stage.addEventListener("pointerdown", event => {
    if (!zoomed || event.pointerType !== "mouse" || event.button !== 0 || event.target !== preview) return;
    drag = {x: event.clientX, y: event.clientY, left: stage.scrollLeft, top: stage.scrollTop};
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener("pointermove", event => {
    if (!drag) return;
    stage.scrollTo(drag.left + drag.x - event.clientX, drag.top + drag.y - event.clientY);
  });
  stage.addEventListener("lostpointercapture", () => { drag = null; });
}

for (const carousel of document.querySelectorAll("[data-carousel]")) {
  const slides = [...carousel.querySelectorAll(".carousel-slide")];
  const thumbs = [...carousel.querySelectorAll(".carousel-thumb")];
  const controls = carousel.querySelector(".carousel-controls");
  const status = carousel.querySelector(".carousel-status");
  const rail = carousel.querySelector(".carousel-thumbs");
  const play = carousel.querySelector(".carousel-play");
  const track = document.createElement("span");
  track.className = "gallery-steps";
  track.setAttribute("aria-hidden", "true");
  const steps = slides.map(() => track.appendChild(document.createElement("i")));
  const count = document.createElement("span");
  const description = document.createElement("span");
  description.className = "sr-only";
  status.replaceChildren(track, count, description);
  for (const button of controls.querySelectorAll("button")) {
    button.title = button.textContent.trim();
    button.setAttribute("aria-label", button.title);
  }
  let active = 0;
  let playback;

  function show(index, moveRail = true) {
    active = (index + slides.length) % slides.length;
    for (const [position, slide] of slides.entries()) {
      slide.hidden = position !== active;
      thumbs[position].setAttribute("aria-pressed", String(position === active));
    }

    const heading = slides[active].querySelector("h3").textContent;
    count.textContent = `${active + 1} / ${slides.length}`;
    description.textContent = " · " + heading;
    steps.forEach((step, i) => step.classList.toggle("current", i === active));
    if (moveRail) {
      slides[active].animate?.(
        [{ opacity: 0.55, transform: "translateY(7px)" }, { opacity: 1, transform: "translateY(0)" }],
        { duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 280, easing: "ease-out" }
      );
      const current = thumbs[active].getBoundingClientRect();
      const bounds = rail.getBoundingClientRect();
      if (current.left < bounds.left) rail.scrollLeft += current.left - bounds.left;
      if (current.right > bounds.right) rail.scrollLeft += current.right - bounds.right;
    }
  }

  carousel.querySelector(".carousel-prev").addEventListener("click", () => show(active - 1));
  carousel.querySelector(".carousel-next").addEventListener("click", () => show(active + 1));
  for (const [index, thumb] of thumbs.entries()) {
    thumb.addEventListener("click", () => show(index));
  }

  function stopPlayback() {
    if (!playback) return;
    clearInterval(playback);
    playback = undefined;
    play.setAttribute("aria-pressed", "false");
    play.title = "Lecture automatique";
    status.setAttribute("aria-live", "polite");
  }

  play?.addEventListener("click", () => {
    if (playback) {
      stopPlayback();
      return;
    }
    play.setAttribute("aria-pressed", "true");
    play.title = "Mettre en pause";
    status.setAttribute("aria-live", "off");
    playback = setInterval(() => {
      if (!document.hidden && !viewer?.open) show(active + 1);
    }, 5600);
  });
  carousel.addEventListener("focusin", (event) => {
    if (event.target !== play) stopPlayback();
  });
  carousel.addEventListener("pointerdown", (event) => {
    if (event.target !== play) stopPlayback();
  });

  carousel.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const offsets = { ArrowLeft: -1, ArrowRight: 1 };
    const offset = offsets[event.key];
    if (!offset) return;
    event.preventDefault();
    const fromSlide = event.target.closest(".carousel-slide");
    const fromThumb = event.target.closest(".carousel-thumb");
    show(active + offset);
    if (fromSlide) slides[active].querySelector("a").focus({ preventScroll: true });
    if (fromThumb) thumbs[active].focus({ preventScroll: true });
  });

  const stage = carousel.querySelector(".carousel-slides");
  let start;
  stage.addEventListener("touchstart", event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive: true});
  stage.addEventListener("touchcancel", () => { start = null; });
  stage.addEventListener("touchend", event => {
    if (!start) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    start = null;
    if (Math.abs(dx) < 48 || Math.abs(dx) < 1.6 * Math.abs(dy)) return;
    if (event.cancelable) event.preventDefault();
    stopPlayback();
    show(active + (dx < 0 ? 1 : -1));
  }, {passive: false});

  show(0, false);
  controls.hidden = false;
  rail.hidden = false;
}

const filters = document.querySelector(".filters");
if (filters) {
  const buttons = [...filters.querySelectorAll("button")];
  const catalogue = document.querySelector("#catalogue-cartes");
  const cards = [...catalogue.querySelectorAll(".card")];
  const results = document.querySelector("#resultats");

  for (const button of buttons) {
    button.addEventListener("click", () => {
      const filter = button.dataset.filter;
      for (const item of buttons) item.setAttribute("aria-pressed", String(item === button));
      for (const card of cards) card.hidden = filter !== "tout" && !card.dataset.uses.split(" ").includes(filter);
      catalogue.classList.toggle("is-filtered", filter !== "tout");
      const count = cards.filter((card) => !card.hidden).length;
      results.textContent = count === 1 ? "1 logiciel affiché" : `${count} logiciels affichés`;
    });
  }
  filters.hidden = false;
}

for (const navigation of document.querySelectorAll("[data-section-nav]")) {
  const targets = [...navigation.querySelectorAll('a[href^="#"]')].map((link) => ({
    link,
    section: document.getElementById(link.hash.slice(1)),
  })).filter(({ section }) => section);
  let current;
  let frame;

  function updateNavigation() {
    frame = undefined;
    const edge = Math.min(window.innerHeight * 0.32, 245);
    let next;
    for (const { link, section } of targets) {
      if (section.getBoundingClientRect().top > edge) break;
      next = link;
    }
    const last = targets.at(-1);
    const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
    if (atBottom && last && last.section.getBoundingClientRect().top < window.innerHeight) next = last.link;

    if (next === current) return;
    current?.removeAttribute("aria-current");
    next?.setAttribute("aria-current", "location");
    current = next;

    if (next && navigation.scrollWidth > navigation.clientWidth) {
      const rail = navigation.getBoundingClientRect();
      const item = next.getBoundingClientRect();
      if (item.left < rail.left) navigation.scrollLeft += item.left - rail.left;
      if (item.right > rail.right) navigation.scrollLeft += item.right - rail.right;
    }
  }

  function scheduleNavigation() {
    if (frame === undefined) frame = requestAnimationFrame(updateNavigation);
  }

  updateNavigation();
  window.addEventListener("scroll", scheduleNavigation, { passive: true });
  window.addEventListener("resize", scheduleNavigation);
}

if ("IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("entered");
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.14 });

  const sections = document.querySelectorAll(".detail-title, .card, .audience, .scenario, .features > div");
  for (const section of sections) observer.observe(section);
}

for (const link of document.querySelectorAll("[data-formats]")) {
  const panel = document.getElementById(link.dataset.formats);
  if (!panel?.showModal) continue;
  link.setAttribute("aria-haspopup", "dialog");
  link.addEventListener("click", event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    panel.showModal();
  });
  panel.addEventListener("click", event => {
    if (event.target !== panel) return;
    const rect = panel.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) panel.close();
  });
}

for (const image of document.querySelectorAll('.paths img')) {
  const hideMissing = () => { image.hidden = true; };
  image.addEventListener('error', hideMissing, {once:true});
  if (image.complete && !image.naturalWidth) hideMissing();
}
