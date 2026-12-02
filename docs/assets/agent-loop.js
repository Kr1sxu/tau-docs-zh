// One counterclockwise revolution passes through the four stages in order.
(() => {
  const figure = document.querySelector(".loop-figure");
  const pointer = figure.querySelector(".loop-pointer");
  const sector = figure.querySelector(".loop-sector");
  const angle = figure.querySelector(".loop-angle");
  const stops = [...figure.querySelectorAll(".loop-stop")];
  const control = figure.querySelector(".loop-control");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const period = 9000;
  let playing = !motion.matches;
  let visible = true;
  let elapsed = playing ? 0 : period / 8;
  let lastTime;
  let frame;
  let stage = -1;

  function draw() {
    const turn = elapsed / period;
    pointer.setAttribute("transform", `rotate(${-360 * turn} 225 146)`);
    sector.setAttribute("stroke-dasharray", `${turn} 1`);
    angle.textContent = `θ = ${(turn * 2 * Math.PI).toFixed(2)}`;
    const next = Math.floor(turn * stops.length);
    if (next !== stage) {
      stops.forEach((stop, index) => stop.classList.toggle("is-active", index === next));
      stage = next;
    }
  }

  function tick(time) {
    if (lastTime !== undefined) elapsed = (elapsed + time - lastTime) % period;
    lastTime = time;
    draw();
    frame = requestAnimationFrame(tick);
  }

  function update() {
    cancelAnimationFrame(frame);
    lastTime = undefined;
    control.title = playing ? "暂停动画" : "播放动画";
    control.setAttribute("aria-label", control.title);
    control.classList.toggle("is-paused", !playing);
    if (playing && visible && !document.hidden) frame = requestAnimationFrame(tick);
  }

  control.hidden = false;
  control.addEventListener("click", () => { playing = !playing; update(); });
  motion.addEventListener("change", () => { playing = !motion.matches; update(); });
  document.addEventListener("visibilitychange", update);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }).observe(figure);
  draw();
  update();
})();
