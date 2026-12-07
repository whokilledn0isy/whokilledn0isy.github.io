// Pixel graffiti logo in the footer.
// When it scrolls into view it plays a pixelate effect, from big blocks to sharp pixels.

(function () {
  const canvas = document.querySelector(".footer-logo");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  const buffer = document.createElement("canvas");
  const bctx = buffer.getContext("2d");
  const img = new Image();
  img.src = canvas.dataset.src;

  // Block sizes for each frame of the effect. The last one is the sharp logo.
  const STEPS = [24, 18, 14, 10, 8, 6, 4, 3, 2, 1];
  const FRAME_MS = 75; // about 0.75 seconds in total
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let block = STEPS[0];
  let played = false;

  function color() {
    return getComputedStyle(document.documentElement).getPropertyValue("--logo-mark").trim();
  }

  function draw() {
    const w = img.width;
    const h = img.height;
    const sw = Math.max(1, Math.round(w / block));
    const sh = Math.max(1, Math.round(h / block));

    // Shrink the logo, then stretch it back up without smoothing to get big blocks
    buffer.width = sw;
    buffer.height = sh;
    bctx.imageSmoothingEnabled = true;
    bctx.drawImage(img, 0, 0, sw, sh);

    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(buffer, 0, 0, sw, sh, 0, 0, w, h);

    // Paint the shape in one quiet color from the theme
    ctx.globalCompositeOperation = "source-in";
    ctx.fillStyle = color();
    ctx.fillRect(0, 0, w, h);
  }

  function play() {
    played = true;
    let i = 0;
    const timer = setInterval(() => {
      block = STEPS[i];
      draw();
      i += 1;
      if (i === STEPS.length) clearInterval(timer);
    }, FRAME_MS);
  }

  img.onload = () => {
    canvas.width = img.width;
    canvas.height = img.height;

    if (calm) {
      block = 1;
      draw();
      return;
    }

    draw();
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && !played) {
        observer.disconnect();
        play();
      }
    }, { threshold: 0.4 });
    observer.observe(canvas);
  };

  // Repaint in the new color when the theme changes
  new MutationObserver(() => img.complete && draw()).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
})();
