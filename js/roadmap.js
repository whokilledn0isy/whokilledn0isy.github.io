// Roadmap line on the Projects page.
// The line connects the project cards and draws itself forward as you scroll.

(function () {
  const roadmaps = document.querySelectorAll(".roadmap");
  if (!roadmaps.length) return;

  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const NS = "http://www.w3.org/2000/svg";
  const items = [];

  // Build a smooth path that goes through every dot, bending left and right between them
  function build(roadmap) {
    const box = roadmap.getBoundingClientRect();
    const dots = Array.from(roadmap.querySelectorAll(".roadmap-dot")).map((dot) => {
      const r = dot.getBoundingClientRect();
      return { x: r.left + r.width / 2 - box.left, y: r.top + r.height / 2 - box.top, dot };
    });
    if (!dots.length) return null;

    const narrow = window.innerWidth <= 760;
    const bend = narrow ? 14 : 70;
    const x = dots[0].x;
    const points = [{ x, y: 0 }, ...dots, { x, y: box.height }];

    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      const side = i % 2 ? bend : -bend;
      const third = (b.y - a.y) / 3;
      d += ` C ${a.x + side} ${a.y + third}, ${b.x + side} ${b.y - third}, ${b.x} ${b.y}`;
    }

    const svg = roadmap.querySelector(".roadmap-line");
    svg.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
    svg.querySelectorAll("path").forEach((p) => p.setAttribute("d", d));

    const progress = svg.querySelector(".roadmap-progress");
    const length = progress.getTotalLength();
    progress.style.strokeDasharray = length;

    return { roadmap, progress, length, dots, height: box.height };
  }

  function layout() {
    items.length = 0;
    roadmaps.forEach((r) => {
      const item = build(r);
      if (item) items.push(item);
    });
    update();
  }

  // How far the line is drawn depends on how far you scrolled through each roadmap
  function update() {
    const view = window.innerHeight;
    items.forEach((item) => {
      const top = item.roadmap.getBoundingClientRect().top;
      const drawn = calm ? 1 : Math.min(1, Math.max(0, (view * 0.65 - top) / item.height));
      item.progress.style.strokeDashoffset = item.length * (1 - drawn);

      // Light up each stop once the line reaches it
      item.dots.forEach((p) => p.dot.classList.toggle("reached", p.y <= drawn * item.height + 1));
    });
  }

  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", layout);
  window.addEventListener("load", layout); // images change the card heights
  layout();
})();
