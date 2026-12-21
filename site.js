const viewer = document.querySelector(".viewer");
const title = viewer.querySelector("h2");
const closeButton = viewer.querySelector("button");
const preview = viewer.querySelector("img");

for (const link of document.querySelectorAll(".capture")) {
  link.addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || !viewer.showModal) return;

    event.preventDefault();
    const image = link.querySelector("img");
    title.textContent = link.dataset.viewerTitle || link.closest(".card").querySelector("h3").textContent;
    preview.alt = image.alt;
    preview.src = link.href;
    viewer.showModal();
  });
}

closeButton.addEventListener("click", () => viewer.close());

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
      if (!document.hidden && !viewer.open) show(active + 1);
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
