// Pixel graffiti logo in the footer.
// When it scrolls into view it types itself out from left to right with a blinking cursor,
// like text in a terminal. Then the footer links and the copyright line type out one by one.
// Only the last line keeps a blinking cursor, so nothing flickers in several places.

(function () {
  const canvas = document.querySelector(".footer-logo");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  const img = new Image();
  img.src = canvas.dataset.src;

  const CURSOR_W = 4; // cursor width in logo pixels
  const GAP = 4; // space between the logo and the cursor
  const TYPE_MS = 70; // time per typed piece
  const BLINK_MS = 530;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let shown = 0; // how many logo columns are visible
  let cursorOn = true;

  // Footer lines that type out after the logo. Their text is saved and cleared until then.
  const lines = Array.from(document.querySelectorAll(".footer-links a, .footer-links small")).map((el) => {
    const text = el.textContent.replace(/\s+/g, " ").trim();
    // Links keep their name while the text types out. A small tag cannot take a label.
    if (el.tagName === "A") el.setAttribute("aria-label", text);
    if (!calm) el.textContent = "";
    return { el, text };
  });

  function typeLines() {
    const cursor = document.createElement("span");
    cursor.className = "type-cursor";
    cursor.setAttribute("aria-hidden", "true");
    let line = 0;
    let char = 0;

    const timer = setInterval(() => {
      const current = lines[line];
      char += 1;
      current.el.textContent = current.text.slice(0, char);
      current.el.appendChild(cursor);

      if (char >= current.text.length) {
        line += 1;
        char = 0;
        if (line === lines.length) {
          clearInterval(timer);
          cursor.classList.add("blink"); // keeps blinking on the last line
        }
      }
    }, 28);
  }

  function color() {
    return getComputedStyle(document.documentElement).getPropertyValue("--logo-mark").trim();
  }

  // Split the logo into pieces that feel like letters.
  // Empty columns are natural breaks. Long joined parts are cut into letter sized chunks.
  function pieces() {
    const probe = document.createElement("canvas");
    probe.width = img.width;
    probe.height = img.height;
    const pctx = probe.getContext("2d");
    pctx.drawImage(img, 0, 0);
    const data = pctx.getImageData(0, 0, img.width, img.height).data;

    const filled = [];
    for (let x = 0; x < img.width; x++) {
      let any = false;
      for (let y = 0; y < img.height && !any; y++) any = data[(y * img.width + x) * 4 + 3] > 0;
      filled.push(any);
    }

    const ends = [];
    let x = 0;
    while (x < img.width) {
      while (x < img.width && !filled[x]) x++;
      const start = x;
      while (x < img.width && filled[x]) x++;
      if (x > start) {
        for (let cut = start + 14; cut < x - 6; cut += 14) ends.push(cut);
        ends.push(x);
      }
    }
    return ends;
  }

  function draw() {
    const w = img.width;
    const h = img.height;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Visible part of the logo
    ctx.globalCompositeOperation = "source-over";
    if (shown > 0) ctx.drawImage(img, 0, 0, shown, h, 0, 0, shown, h);
    ctx.globalCompositeOperation = "source-in";
    ctx.fillStyle = color();
    ctx.fillRect(0, 0, canvas.width, h);

    // Blinking cursor right after the last typed piece
    ctx.globalCompositeOperation = "source-over";
    if (cursorOn) {
      ctx.fillStyle = color();
      ctx.fillRect(shown + GAP, 6, CURSOR_W, h - 12);
    }
  }

  function blink() {
    setInterval(() => {
      cursorOn = !cursorOn;
      draw();
    }, BLINK_MS);
  }

  function type() {
    const ends = pieces();
    let i = 0;
    const timer = setInterval(() => {
      shown = ends[i];
      cursorOn = true;
      draw();
      i += 1;
      if (i === ends.length) {
        clearInterval(timer);
        // Hand the cursor over to the footer lines
        cursorOn = false;
        draw();
        if (lines.length) typeLines();
        else blink();
      }
    }, TYPE_MS);
  }

  img.onload = () => {
    canvas.width = img.width + GAP + CURSOR_W;
    canvas.height = img.height;

    if (calm) {
      shown = img.width;
      draw();
      return;
    }

    draw(); // just the cursor at the start
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) {
        observer.disconnect();
        type();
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
