// The pixel font text under headings appears with a quick pixelate effect,
// from big blocks to sharp text. The text stays normal HTML for screen readers.
// The blocks come from SVG filters in the page (#px-12 to #px-2) used by a CSS animation.

(function () {
  const blocks = document.querySelectorAll(
    ".hero-lead, .statement p, .card p, .about-block p, .about-block ul"
  );
  if (!blocks.length) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.3 }
  );

  blocks.forEach((el) => {
    el.classList.add("pixel-in");
    observer.observe(el);
  });
})();
