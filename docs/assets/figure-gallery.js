// Timing follows the upstream Tau homepage (MIT): draw each figure on first entry.
(() => {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (motion.matches || !("IntersectionObserver" in window)) return;

  const strokeTime = 500;
  const fadeTime = 400;
  const figures = document.querySelectorAll(".book-sketch");
  const sequences = new Map();
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const figure = entry.target;
      const { marks, step, timers } = sequences.get(figure);
      observer.unobserve(figure);
      figure.classList.remove("is-pending");
      marks.forEach((mark, index) => {
        if (mark.hasAttribute("marker-end")) {
          timers.push(setTimeout(() => mark.classList.remove("hide-arrow"), index * step + strokeTime));
        }
      });
      timers.push(setTimeout(() => finish(figure), marks.length * step + strokeTime + fadeTime + 300));
    }
  }, { threshold: 0.3 });

  function finish(figure) {
    const sequence = sequences.get(figure);
    if (!sequence) return;
    observer.unobserve(figure);
    sequence.timers.forEach(clearTimeout);
    figure.classList.remove("is-pending");
    for (const mark of sequence.marks) {
      if (mark.classList.contains("draw-stroke")) mark.removeAttribute("pathLength");
      mark.classList.remove("draw-stroke", "fade-mark", "hide-arrow");
      mark.style.removeProperty("--draw-delay");
    }
    sequences.delete(figure);
  }

  for (const figure of figures) {
    const marks = [...figure.querySelectorAll("svg path, svg circle, svg text")].filter(mark => !mark.closest("defs"));
    const step = Math.min(70, 1600 / marks.length);
    marks.forEach((mark, index) => {
      mark.style.setProperty("--draw-delay", `${index * step}ms`);
      if (mark.closest(".ink") && mark.tagName !== "text" && !mark.classList.contains("flow")) {
        mark.setAttribute("pathLength", "1");
        mark.classList.add("draw-stroke");
      } else {
        mark.classList.add("fade-mark");
      }
      if (mark.hasAttribute("marker-end")) mark.classList.add("hide-arrow");
    });
    sequences.set(figure, { marks, step, timers: [] });
    figure.classList.add("is-pending");
    observer.observe(figure);
  }

  motion.addEventListener("change", () => {
    if (motion.matches) sequences.forEach((_, figure) => finish(figure));
  });
})();
