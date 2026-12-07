// Headings appear with a pixelate effect, from big blocks to sharp text.
// The text stays normal HTML, so screen readers and search see it as usual.
// The blocks come from SVG filters in the page (#px-20 to #px-3) used by a CSS animation.

(function () {
  const headings = document.querySelectorAll(".pixel-in");
  if (!headings.length) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.2 }
  );

  headings.forEach((heading) => observer.observe(heading));
})();
