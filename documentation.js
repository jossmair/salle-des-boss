(() => {
  const dialog = document.getElementById("boss-documentation");
  if (!dialog || typeof dialog.showModal !== "function") return;
  const reader = dialog.querySelector(".doc-reader");
  const mobileChoice = dialog.querySelector(".doc-mobile-select");
  const chapters = [...dialog.querySelectorAll("[data-doc-chapter]")];
  const articles = [...dialog.querySelectorAll(".doc-article")];
  let opener = null;
  const select = (id, focus=true) => {
    const article = articles.find(a => a.id === "doc-" + id);
    if (!article) return false;
    articles.forEach(a => { a.hidden = a !== article; });
    chapters.forEach(b => {
      if (b.dataset.docChapter === id) b.setAttribute("aria-current","true");
      else b.removeAttribute("aria-current");
    });
    if (mobileChoice) mobileChoice.value = id;
    reader.scrollTop = 0;
    if (focus) article.querySelector("h2").focus({preventScroll:true});
    const active = chapters.find(b => b.dataset.docChapter === id);
    if (active && dialog.open) {
      const rail = active.parentElement, a = active.getBoundingClientRect(), r = rail.getBoundingClientRect();
      if (a.left < r.left) rail.scrollLeft -= r.left - a.left;
      if (a.right > r.right) rail.scrollLeft += a.right - r.right;
    }
    return true;
  };
  document.querySelectorAll("[data-doc-open]").forEach(link => {
    link.setAttribute("aria-haspopup", "dialog");
    link.setAttribute("aria-controls", dialog.id);
    link.addEventListener("click", e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0 || !select(link.dataset.docOpen,false)) return;
      e.preventDefault(); opener = link;
      dialog.showModal();
      document.documentElement.classList.add("boss-doc-active");
      select(link.dataset.docOpen);
    });
  });
  chapters.forEach(button => button.addEventListener("click", () => select(button.dataset.docChapter)));
  mobileChoice?.addEventListener("change", () => select(mobileChoice.value));
  dialog.querySelector(".doc-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", e => {
    if (e.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
    }
    if (e.target.closest("[data-doc-jump]")) { opener = null; dialog.close(); }
  });
  dialog.addEventListener("close", () => {
    document.documentElement.classList.remove("boss-doc-active");
    if (opener) opener.focus({preventScroll:true});
    opener = null;
  });
})();
