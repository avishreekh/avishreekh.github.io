(() => {
  const navbar = document.getElementById("navbar");
  if (!navbar) return;
  const links = Array.from(navbar.querySelectorAll("a[data-section]"));
  if (!links.length) return;
  const sections = links.map(link => ({
    id: link.dataset.section,
    element: document.getElementById(link.dataset.section),
  })).filter(section => section.element);
  const validSection = id => links.some(link => link.dataset.section === id);
  let chosen = validSection(location.hash.slice(1)) ? location.hash.slice(1) : null;
  let framePending = false;

  function setActive(id) {
    links.forEach(link => {
      const active = link.dataset.section === id;
      link.parentElement.classList.toggle("active", active);
      if (active) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  }

  function update() {
    framePending = false;
    if (chosen) return setActive(chosen);
    if (!sections.length) return;
    const marker = navbar.getBoundingClientRect().bottom + 32;
    let current = sections[0].id;
    sections.forEach(section => {
      if (section.element.getBoundingClientRect().top <= marker) current = section.id;
    });
    if (window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
      current = sections[sections.length - 1].id;
    }
    setActive(current);
  }

  function schedule() {
    if (framePending) return;
    framePending = true;
    requestAnimationFrame(update);
  }

  links.forEach(link => link.addEventListener("click", () => {
    // Preserve an explicitly chosen section when a short final section cannot reach the top.
    chosen = link.dataset.section;
    setActive(chosen);
  }));
  function resumeTracking() {
    chosen = null;
    schedule();
  }
  window.addEventListener("wheel", resumeTracking, { passive: true });
  window.addEventListener("touchmove", resumeTracking, { passive: true });
  window.addEventListener("keydown", event => {
    if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(event.key)) resumeTracking();
  });
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  window.addEventListener("load", schedule);
  window.addEventListener("hashchange", () => {
    chosen = validSection(location.hash.slice(1)) ? location.hash.slice(1) : null;
    schedule();
  });
  schedule();
})();
