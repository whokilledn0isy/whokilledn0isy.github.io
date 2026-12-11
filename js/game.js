// Secret mini game "N0isy run". Click the mascot logo 5 times to open it.
// The whole site pixelates, then the game opens in a retro desktop window
// with a moving purple gradient behind it.
// A small pixel platformer starring the mascot: run, jump, collect gems,
// stomp the glitch blobs and reach the beacon at the end of the level.
// Arrow keys or A and D to move, Space, W or Up to jump, Esc to close.
// On phones there are touch buttons under the game.

(function () {
  // Images are found next to this script, so the game also works on the 404 page,
  // which can show up at any address
  const ROOT = (document.currentScript && document.currentScript.src.split("js/game.js")[0]) || "";
  const logo = document.querySelector(".nav-logo");
  if (!logo) return;

  // ---------- Opening it with 5 clicks ----------
  // One click still goes home. Quick clicks in a row count toward the secret.

  const logoImg = logo.querySelector("img") || logo;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Safari draws SVG pixel filters slowly and wrongly, so it gets an intro without them
  const webkit = document.documentElement.classList.contains("webkit");
  let clicks = 0;
  let clickTimer = null;

  logo.addEventListener("click", (e) => {
    e.preventDefault();
    clicks += 1;
    clearTimeout(clickTimer);
    // From the second quick click, get the game ready in the background, so the
    // window and its background do not make the intro stutter later
    if (clicks === 2) setTimeout(safePrepare, 0);
    // Each quick click after the first makes the mascot a bit more pixelated, a hint
    // that something is about to happen
    if (clicks >= 2 && clicks < 5 && !calm && !webkit) {
      addPixelFilters();
      logoImg.style.filter = `url(#gpx-${[4, 4, 8, 12][clicks - 1]})`;
    }
    if (clicks >= 5) {
      clicks = 0;
      playIntro();
      return;
    }
    clickTimer = setTimeout(() => {
      if (clicks === 1) window.location.href = logo.getAttribute("href");
      clicks = 0;
      logoImg.style.filter = "";
    }, 450);
  });

  // Buttons on the page that open the game straight away, for people who
  // do not know the secret (the Projects card and the About console)
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-play-game]")) playIntro();
  });
  window.playN0isyRun = () => playIntro();

  // ---------- Level ----------
  // # ground   = block   o gem   e glitch blob   P start   F beacon

  const LEVEL = [
    "..............................................................................................................",
    "..............................................................................................................",
    "................................................................................................o.............",
    "....................................................oooo......................................................",
    "............................o..oooo.................====........................................=.............",
    "............oooo...............====.............o.......................o......................==.............",
    "............====............=..................===..................o...=.........o...........===.............",
    "......ooo..................==............===........................=...=.........=..........====.............",
    "..P...............e.......===.......e.............e......e..........=...=..e..e.........e...=====......F......",
    "#####################..##################...#################...#################...##########################",
    "#####################..##################...#################...#################...##########################",
  ];

  const T = 16; // tile size in game pixels
  const VIEW_W = 320;
  const VIEW_H = 180;
  const TOP = VIEW_H - LEVEL.length * T; // small gap at the top
  const COLS = LEVEL[0].length;
  const CHECKPOINTS = [0, 44, 84]; // tile columns where you come back after a hit

  const C = {
    skyTop: "#0c0818",
    skyBottom: "#24124a",
    star: "#cbbcff",
    hillFar: "#1b1036",
    hillNear: "#241447",
    ground: "#2a1a52",
    groundTop: "#7c5ce0",
    groundDot: "#3a2670",
    block: "#3d2770",
    blockLight: "#8b6cf0",
    blockDark: "#22153f",
    gem: "#c4b5fd",
    gemLight: "#ffffff",
    gemDark: "#7c5ce0",
    blob: "#d946ef",
    blobDark: "#86198f",
    pole: "#e9ddff",
    flag: "#8b5cf6",
    text: "#f3f0f8",
  };

  // ---------- DOM ----------

  let overlay, win, help, canvas, ctx, sprite, runSheet;
  const keys = { left: false, right: false, jump: false };
  let jumpPressed = false; // true for the frame the jump starts
  let running = false;
  let frameId = null;

  function buildOverlay() {
    overlay = document.createElement("div");
    overlay.className = "game-overlay";
    overlay.innerHTML = `
      <div class="game-backdrop" aria-hidden="true"></div>
      <div class="xp-window" role="dialog" aria-modal="true" aria-label="N0isy run, a secret mini game">
        <div class="xp-titlebar">
          <img class="xp-icon" src="${ROOT}images/mascot-sprite.png" alt="">
          <span class="xp-title">N0isy run</span>
          <div class="xp-buttons">
            <button class="xp-btn xp-min" aria-label="Minimize the game"></button>
            <button class="xp-btn xp-max" aria-label="Make the window bigger"></button>
            <button class="xp-btn xp-close" aria-label="Close the game"></button>
          </div>
        </div>
        <div class="xp-menu">
          <button class="xp-menu-item" data-action="new">New game</button>
          <button class="xp-menu-item" data-action="help">Help</button>
        </div>
        <div class="xp-body">
          <canvas class="game-canvas" tabindex="-1" width="${VIEW_W}" height="${VIEW_H}"></canvas>
          <div class="game-touch" aria-hidden="true">
            <div class="game-pad">
              <button data-key="left">&#9664;</button>
              <button data-key="right">&#9654;</button>
            </div>
            <button class="game-jump" data-key="jump">jump</button>
          </div>
        </div>
        <div class="xp-status">
          <span class="xp-status-gems">0 gems</span>
        </div>
        <div class="xp-dialog" role="dialog" aria-modal="true" aria-labelledby="xp-help-title" hidden>
          <div class="xp-titlebar">
            <span class="xp-title" id="xp-help-title">Help</span>
            <div class="xp-buttons">
              <button class="xp-btn xp-close" data-help-close aria-label="Close help"></button>
            </div>
          </div>
          <div class="xp-dialog-body">
            <p class="xp-help-goal">Grab the gems, jump on the glitches and reach the beacon at the end of the level. You have 3 lives.</p>
            <dl class="xp-keys">
              <dt>Run</dt><dd data-keys="Arrow keys or A and D" data-touch="Left and right buttons"></dd>
              <dt>Jump</dt><dd data-keys="Space, W or Up. Hold for a higher jump" data-touch="Jump button. Hold for a higher jump"></dd>
              <dt>Start again</dt><dd data-keys="New game in the menu" data-touch="New game in the menu"></dd>
              <dt>Close</dt><dd data-keys="Esc or the red button" data-touch="The red button"></dd>
            </dl>
          </div>
          <div class="xp-dialog-actions">
            <button class="xp-push" data-help-close>OK</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    win = overlay.querySelector(".xp-window");
    help = overlay.querySelector(".xp-dialog");
    const touch = window.matchMedia("(pointer: coarse)").matches;
    help.querySelectorAll("dd").forEach((dd) => {
      dd.textContent = touch ? dd.dataset.touch : dd.dataset.keys;
    });

    // The moving purple gradient behind the window, the same one as on the About page
    const backdrop = overlay.querySelector(".game-backdrop");
    const addBackdrop = () => window.createVelaris && window.createVelaris(backdrop, {
      theme: "dark",
      colors: ["#5b21b6", "#7c3aed", "#3b1a7a", "#0b0716"], // a bit brighter than the page, so the window stands out
    });
    if (window.createVelaris) addBackdrop();
    else {
      const script = document.createElement("script");
      script.src = "js/velaris.js?v=4";
      script.onload = addBackdrop;
      document.head.appendChild(script);
    }

    canvas = overlay.querySelector(".game-canvas");
    ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    sprite = new Image();
    sprite.src = ROOT + "images/mascot-sprite.png"; // small hand made version of the logo
    runSheet = new Image();
    runSheet.src = ROOT + "images/mascot-run.png?v=1"; // the same mascot with legs, frame by frame

    overlay.querySelector(".xp-buttons .xp-close").addEventListener("click", closeGame);
    overlay.querySelector(".xp-min").addEventListener("click", minimizeGame);
    overlay.querySelector(".xp-max").addEventListener("click", () => win.classList.toggle("max"));
    overlay.querySelector(".xp-titlebar").addEventListener("dblclick", () => win.classList.toggle("max"));
    overlay.querySelector('[data-action="new"]').addEventListener("click", (e) => {
      resetGame();
      state = "play";
      e.currentTarget.blur();
    });
    overlay.querySelector('[data-action="help"]').addEventListener("click", () => {
      if (help.hidden) openHelp();
      else closeHelp();
    });
    help.querySelectorAll("[data-help-close]").forEach((b) => b.addEventListener("click", closeHelp));
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) closeGame();
    });

    // Touch buttons. Pointer events so two fingers can run and jump at once.
    overlay.querySelectorAll("[data-key]").forEach((btn) => {
      const key = btn.dataset.key;
      const down = (e) => {
        e.preventDefault();
        if (key === "jump" && !keys.jump) jumpPressed = true;
        keys[key] = true;
        btn.classList.add("down");
      };
      const up = (e) => {
        e.preventDefault();
        keys[key] = false;
        btn.classList.remove("down");
      };
      btn.addEventListener("pointerdown", down);
      btn.addEventListener("pointerup", up);
      btn.addEventListener("pointercancel", up);
      btn.addEventListener("pointerleave", up);
    });

    // Tap the game screen to start or restart
    canvas.addEventListener("pointerdown", () => {
      if (state !== "play") jumpPressed = true;
    });
  }

  const KEYMAP = {
    ArrowLeft: "left", KeyA: "left",
    ArrowRight: "right", KeyD: "right",
    ArrowUp: "jump", KeyW: "jump", Space: "jump",
  };

  // Help window. The game waits while it is open.
  function openHelp() {
    help.hidden = false;
    keys.left = keys.right = keys.jump = false;
    help.querySelector(".xp-push").focus();
  }

  function closeHelp() {
    help.hidden = true;
    canvas.focus();
  }

  function onKeyDown(e) {
    if (help && !help.hidden) {
      if (e.code === "Escape" || e.code === "Enter") {
        e.preventDefault();
        closeHelp();
      }
      return;
    }
    if (e.code === "Escape") {
      closeGame();
      return;
    }
    const key = KEYMAP[e.code];
    if (!key) return;
    e.preventDefault();
    if (key === "jump" && !keys.jump) jumpPressed = true;
    keys[key] = true;
  }

  function onKeyUp(e) {
    const key = KEYMAP[e.code];
    if (key) keys[key] = false;
  }

  // ---------- Intro: the whole site turns into big pixels, then the window opens ----------

  const PIXEL_SIZES = [4, 8, 12, 16, 24, 32];
  let introBusy = false;

  function addPixelFilters() {
    if (document.getElementById("gpx-4")) return;
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("width", "0");
    svg.setAttribute("height", "0");
    svg.setAttribute("aria-hidden", "true");
    svg.style.position = "absolute";
    svg.innerHTML = PIXEL_SIZES.map((n) => {
      const h = n / 2;
      return `<filter id="gpx-${n}" x="0" y="0" width="100%" height="100%">` +
        `<feFlood x="${h}" y="${h}" width="1" height="1"/><feComposite width="${n}" height="${n}"/>` +
        `<feTile result="grid"/><feComposite in="SourceGraphic" in2="grid" operator="in"/>` +
        `<feMorphology operator="dilate" radius="${h}"/></filter>`;
    }).join("");
    document.body.appendChild(svg);
  }

  // Square tiles fill the screen in random order, like an old screen fade
  function dissolve(duration, colorful) {
    return new Promise((resolve) => {
      const cover = document.createElement("canvas");
      cover.className = "game-dissolve";
      const size = 24;
      const cols = Math.ceil(window.innerWidth / size);
      const rows = Math.ceil(window.innerHeight / size);
      cover.width = cols;
      cover.height = rows;
      document.body.appendChild(cover);
      const c = cover.getContext("2d");
      c.fillStyle = "#05030c";
      const cells = [];
      for (let i = 0; i < cols * rows; i++) cells.push(i);
      // In Safari the tiles first flash in site colors, which looks like the page breaking into pixels
      const shades = ["#5b21b6", "#7c5ce0", "#c4b5fd", "#2a1a52", "#1b1036"];
      for (let i = cells.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [cells[i], cells[j]] = [cells[j], cells[i]];
      }
      const start = performance.now();
      let done = 0;
      (function step(now) {
        const target = Math.min(cells.length, Math.floor(((now - start) / duration) * cells.length));
        for (; done < target; done++) {
          const cell = cells[done];
          if (colorful) {
            c.fillStyle = shades[cell % shades.length];
            c.fillRect(cell % cols, Math.floor(cell / cols), 1, 1);
            const back = cells[Math.floor(done * 0.6)]; // older tiles turn dark
            c.fillStyle = "#05030c";
            c.fillRect(back % cols, Math.floor(back / cols), 1, 1);
          } else c.fillRect(cell % cols, Math.floor(cell / cols), 1, 1);
        }
        if (done < cells.length) requestAnimationFrame(step);
        else {
          c.fillStyle = "#05030c";
          c.fillRect(0, 0, cols, rows);
          resolve(cover);
        }
      })(start);
    });
  }

  function wait(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  // A filter on a very tall element makes the browser redraw the whole page and
  // freezes the animation. So only pieces that are on screen and not much taller
  // than the window get the pixel filter.
  function visibleParts() {
    const parts = [];
    const vh = window.innerHeight;
    const walk = (el) => {
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh || r.width === 0) return;
      const kids = Array.from(el.children).filter((k) => !k.matches("script, svg, .game-overlay"));
      if (r.height <= vh * 1.2 || kids.length === 0) parts.push(el);
      else kids.forEach(walk);
    };
    Array.from(document.body.children)
      .filter((el) => el.matches("header, main, footer"))
      .forEach(walk);
    return parts;
  }

  // Build the window and draw it once, almost invisible, so the browser sets up
  // WebGL, the canvas and the fonts before the intro instead of during it
  function prepare() {
    addPixelFilters();
    if (overlay) return;
    buildOverlay();
    overlay.classList.add("open", "warm");
    resetGame();
    if (sprite.naturalWidth) draw();
    requestAnimationFrame(() => requestAnimationFrame(() => overlay.classList.remove("open", "warm")));
  }

  function safePrepare() {
    try {
      prepare();
    } catch (err) {
      console.warn("N0isy run could not get ready early", err);
    }
  }

  async function playIntro() {
    if (introBusy || running) return;
    if (calm) {
      openGame();
      return;
    }
    introBusy = true;
    let cover = null;
    let parts = [];
    try {
      safePrepare();
      if (!webkit) {
        parts = visibleParts();
        for (const n of PIXEL_SIZES) {
          parts.forEach((el) => (el.style.filter = `url(#gpx-${n})`));
          await wait(110);
        }
      }
      cover = await dissolve(webkit ? 700 : 450, webkit);
    } catch (err) {
      console.warn("N0isy run intro failed, opening the game anyway", err);
    }
    parts.forEach((el) => (el.style.filter = ""));
    logoImg.style.filter = "";
    openGame();
    if (cover) {
      await wait(30);
      cover.classList.add("gone");
      await wait(400);
      cover.remove();
    }
    introBusy = false;
  }

  let opener = null; // what had focus before the game, it gets focus back on close

  function openGame() {
    opener = document.activeElement;
    if (!overlay) buildOverlay();
    win.classList.remove("min");
    overlay.classList.add("open");
    document.body.classList.add("game-open");
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    canvas.focus(); // not a button, so Space never presses it by accident
    resetGame();
    state = "title";
    running = true;
    last = performance.now();
    acc = 0;
    frameId = requestAnimationFrame(loop);
  }

  function closeGame() {
    running = false;
    cancelAnimationFrame(frameId);
    overlay.classList.remove("open");
    win.classList.remove("min", "max");
    help.hidden = true;
    document.body.classList.remove("game-open");
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    keys.left = keys.right = keys.jump = false;
    (opener && opener !== document.body && document.contains(opener) ? opener : logo).focus();
  }

  // Minimize shrinks the window into the corner, then closes the game
  function minimizeGame() {
    win.classList.add("min");
    setTimeout(closeGame, calm ? 0 : 320);
  }

  // Pause when the tab is hidden
  document.addEventListener("visibilitychange", () => {
    if (!running) return;
    if (document.hidden) cancelAnimationFrame(frameId);
    else {
      last = performance.now();
      frameId = requestAnimationFrame(loop);
    }
  });

  // ---------- Game state ----------

  let state = "title"; // title, play, win, over
  let player, enemies, gems, flag, solids, camX, gemCount, gemTotal, lives, checkpoint, ticks, playTime, hurtTimer, particles;

  function tileAt(col, row) {
    if (row < 0 || row >= LEVEL.length || col < 0 || col >= COLS) return ".";
    return solids[row][col] ? "#" : ".";
  }

  function resetGame() {
    solids = LEVEL.map((row) => Array.from(row, (ch) => ch === "#" || ch === "="));
    enemies = [];
    gems = [];
    particles = [];
    LEVEL.forEach((row, r) => {
      Array.from(row).forEach((ch, c) => {
        const x = c * T;
        const y = TOP + r * T;
        if (ch === "o") gems.push({ x: x + 4, y: y + 4, taken: false, phase: c });
        if (ch === "e") enemies.push({ x: x + 1, y: y + 4, w: 14, h: 12, vx: -0.5, vy: 0, dead: 0 });
        if (ch === "F") flag = { x: x + 6, y: y - 48, w: 6, h: 64 };
      });
    });
    gemCount = 0;
    gemTotal = gems.length;
    lives = 3;
    ticks = 0;
    playTime = 0;
    checkpoint = 0;
    spawn();
  }

  function spawn() {
    const col = CHECKPOINTS[checkpoint] + 2;
    player = {
      x: col * T, y: TOP + 6 * T, w: 12, h: 18,
      vx: 0, vy: 0, onGround: false, coyote: 0, buffer: 0, face: 1, squash: 0,
    };
    // Drop straight onto the ground so the mascot never hangs in the air
    for (let i = 0; i < 200 && !player.onGround; i++) {
      player.vy = 4;
      moveBox(player);
    }
    player.vy = 0;
    hurtTimer = 0;
    camX = Math.max(0, player.x - VIEW_W / 3);
  }

  function solidAt(px, py) {
    const col = Math.floor(px / T);
    const row = Math.floor((py - TOP) / T);
    return tileAt(col, row) === "#";
  }

  // Move a box and stop it at solid tiles, first sideways and then up or down
  function moveBox(b) {
    b.x += b.vx;
    if (b.vx > 0 && (solidAt(b.x + b.w, b.y + 1) || solidAt(b.x + b.w, b.y + b.h - 1))) {
      b.x = Math.floor((b.x + b.w) / T) * T - b.w - 0.01;
      b.hitWall = true;
    } else if (b.vx < 0 && (solidAt(b.x, b.y + 1) || solidAt(b.x, b.y + b.h - 1))) {
      b.x = Math.floor(b.x / T) * T + T + 0.01;
      b.hitWall = true;
    } else b.hitWall = false;
    b.x = Math.max(0, Math.min(b.x, COLS * T - b.w));

    b.y += b.vy;
    b.onGround = false;
    if (b.vy > 0 && (solidAt(b.x + 1, b.y + b.h) || solidAt(b.x + b.w - 1, b.y + b.h))) {
      b.y = Math.floor((b.y + b.h - TOP) / T) * T + TOP - b.h;
      b.vy = 0;
      b.onGround = true;
    } else if (b.vy < 0 && (solidAt(b.x + 1, b.y) || solidAt(b.x + b.w - 1, b.y))) {
      b.y = Math.floor((b.y - TOP) / T) * T + T + TOP;
      b.vy = 0;
    }
  }

  function overlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      particles.push({ x, y, vx: (Math.random() - 0.5) * 2.4, vy: -Math.random() * 2.4, life: 24, color });
    }
  }

  function hurt() {
    lives -= 1;
    burst(player.x + 6, player.y + 9, C.gem, 12);
    if (lives <= 0) {
      state = "over";
      return;
    }
    spawn();
    hurtTimer = 60;
  }

  // ---------- Update ----------

  function update() {
    ticks += 1;

    if (state !== "play") {
      if (jumpPressed) {
        if (state !== "title") resetGame();
        state = "play";
      }
      jumpPressed = false;
      return;
    }

    playTime += 1;
    const p = player;

    // Running
    if (keys.left) { p.vx = Math.max(p.vx - 0.3, -2.2); p.face = -1; }
    else if (keys.right) { p.vx = Math.min(p.vx + 0.3, 2.2); p.face = 1; }
    else p.vx *= 0.75;
    if (Math.abs(p.vx) < 0.05) p.vx = 0;

    // Jumping, with a little forgiveness at ledges and for early presses
    p.coyote = p.onGround ? 6 : p.coyote - 1;
    p.buffer = jumpPressed ? 6 : p.buffer - 1;
    jumpPressed = false;
    if (p.buffer > 0 && p.coyote > 0) {
      p.vy = -5.6;
      p.buffer = 0;
      p.coyote = 0;
      p.squash = -6; // stretch on take off
    }
    if (!keys.jump && p.vy < -2) p.vy = -2; // short hop when you let go early

    p.vy = Math.min(p.vy + 0.3, 6);
    const wasOnGround = p.onGround;
    moveBox(p);
    if (!wasOnGround && p.onGround) p.squash = 6; // squash on landing
    p.squash += p.squash > 0 ? -1 : p.squash < 0 ? 1 : 0;
    p.frame = playerFrame(p);

    // Fell into a gap
    if (p.y > VIEW_H + 20) hurt();

    // Checkpoints
    CHECKPOINTS.forEach((col, i) => {
      if (p.x > col * T + T * 2 && i > checkpoint) checkpoint = i;
    });

    // Gems
    gems.forEach((g) => {
      if (!g.taken && overlap(p, { x: g.x, y: g.y, w: 8, h: 8 })) {
        g.taken = true;
        gemCount += 1;
        burst(g.x + 4, g.y + 4, C.gemLight, 6);
      }
    });

    // Glitch blobs
    enemies.forEach((e) => {
      if (e.dead) { e.dead += 1; return; }
      e.vy = Math.min(e.vy + 0.3, 6);
      const before = e.x;
      moveBox(e);
      const ahead = e.vx > 0 ? e.x + e.w + 1 : e.x - 1;
      if (e.hitWall || (e.onGround && !solidAt(ahead, e.y + e.h + 2))) {
        e.x = before;
        e.vx = -e.vx;
      }
      if (hurtTimer === 0 && overlap(p, e)) {
        const fromAbove = p.vy > 0 && p.y + p.h - e.y < 9;
        if (fromAbove) {
          e.dead = 1;
          p.vy = -4.2;
          burst(e.x + 7, e.y + 4, C.blob, 8);
        } else hurt();
      }
    });
    enemies = enemies.filter((e) => e.dead < 20);
    if (hurtTimer > 0) hurtTimer -= 1;

    // Beacon at the end
    if (overlap(p, flag)) {
      state = "win";
      burst(flag.x, flag.y + 10, C.gemLight, 30);
    }

    // Camera follows with the player a bit left of center
    const target = Math.max(0, Math.min(p.x - VIEW_W * 0.4, COLS * T - VIEW_W));
    camX += (target - camX) * 0.15;
  }

  function updateParticles() {
    particles.forEach((q) => {
      q.x += q.vx;
      q.y += q.vy;
      q.vy += 0.15;
      q.life -= 1;
    });
    particles = particles.filter((q) => q.life > 0);
  }

  // ---------- Drawing ----------

  const stars = Array.from({ length: 40 }, (_, i) => ({
    x: (i * 97) % 640,
    y: (i * 53) % 100,
    s: i % 3 === 0 ? 2 : 1,
  }));

  function hills(offset, color, height, spread) {
    ctx.fillStyle = color;
    for (let x = -32; x < VIEW_W + 32; x += 4) {
      const wx = x + offset;
      const h = Math.round(height + Math.sin(wx / spread) * 14 + Math.sin(wx / (spread / 2.7)) * 6);
      ctx.fillRect(x, VIEW_H - h, 4, h);
    }
  }

  function drawBackground() {
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    grad.addColorStop(0, C.skyTop);
    grad.addColorStop(1, C.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    ctx.fillStyle = C.star;
    stars.forEach((s) => {
      const x = Math.round(((s.x - camX * 0.1) % 640 + 640) % 640) - 160;
      const twinkle = (ticks + s.x) % 90 < 6 ? 0 : 1;
      if (twinkle) ctx.fillRect(x, s.y, s.s, s.s);
    });

    hills(Math.round(camX * 0.25), C.hillFar, 70, 60);
    hills(Math.round(camX * 0.5), C.hillNear, 46, 40);
  }

  function drawTiles() {
    const first = Math.max(0, Math.floor(camX / T));
    const lastCol = Math.min(COLS - 1, first + Math.ceil(VIEW_W / T) + 1);
    const cx = Math.round(camX);
    for (let r = 0; r < LEVEL.length; r++) {
      for (let c = first; c <= lastCol; c++) {
        const ch = LEVEL[r][c];
        const x = c * T - cx;
        const y = TOP + r * T;
        if (ch === "#") {
          ctx.fillStyle = C.ground;
          ctx.fillRect(x, y, T, T);
          if (LEVEL[r - 1] && LEVEL[r - 1][c] !== "#") {
            ctx.fillStyle = C.groundTop;
            ctx.fillRect(x, y, T, 3);
          }
          ctx.fillStyle = C.groundDot;
          ctx.fillRect(x + ((c * 7) % 11) + 2, y + 7, 2, 2);
          ctx.fillRect(x + ((c * 5) % 9) + 4, y + 12, 1, 1);
        } else if (ch === "=") {
          ctx.fillStyle = C.block;
          ctx.fillRect(x, y, T, T);
          ctx.fillStyle = C.blockLight;
          ctx.fillRect(x, y, T, 2);
          ctx.fillRect(x, y, 2, T);
          ctx.fillStyle = C.blockDark;
          ctx.fillRect(x, y + T - 2, T, 2);
          ctx.fillRect(x + T - 2, y, 2, T);
          ctx.fillRect(x + 6, y + 6, 4, 4);
        }
      }
    }
  }

  function drawGem(x, y) {
    ctx.fillStyle = C.gemDark;
    ctx.fillRect(x + 2, y, 4, 8);
    ctx.fillRect(x, y + 2, 8, 4);
    ctx.fillStyle = C.gem;
    ctx.fillRect(x + 3, y + 1, 2, 6);
    ctx.fillRect(x + 1, y + 3, 6, 2);
    ctx.fillStyle = C.gemLight;
    ctx.fillRect(x + 3, y + 2, 1, 1);
  }

  function drawBlob(e, x) {
    const y = Math.round(e.y);
    if (e.dead) {
      ctx.fillStyle = C.blobDark;
      ctx.fillRect(x, y + 8, 14, 4);
      return;
    }
    const step = Math.floor(ticks / 10) % 2;
    ctx.fillStyle = C.blobDark;
    ctx.fillRect(x + 1, y + 2 + step, 12, 10 - step);
    ctx.fillStyle = C.blob;
    ctx.fillRect(x + 2, y + 1 + step, 10, 9 - step);
    ctx.fillRect(x, y + 5 + step, 14, 5 - step);
    // Glitch stripe that jumps around
    ctx.fillStyle = "#f5d0fe";
    ctx.fillRect(x + ((ticks >> 3) % 8) + 2, y + 4 + step, 3, 1);
    // Eyes look where it walks
    const look = e.vx > 0 ? 1 : 0;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x + 3 + look * 2, y + 5 + step, 3, 3);
    ctx.fillRect(x + 8 + look * 2, y + 5 + step, 3, 3);
    ctx.fillStyle = "#1a0b2e";
    ctx.fillRect(x + 4 + look * 2, y + 6 + step, 1, 2);
    ctx.fillRect(x + 9 + look * 2, y + 6 + step, 1, 2);
  }

  function drawFlag(x) {
    const y = Math.round(flag.y);
    ctx.fillStyle = C.pole;
    ctx.fillRect(x + 2, y, 2, flag.h);
    ctx.fillRect(x, y - 3, 6, 4);
    const wave = Math.floor(ticks / 12) % 2;
    ctx.fillStyle = C.flag;
    ctx.fillRect(x + 4, y + 2 + wave, 18, 10);
    ctx.fillRect(x + 22, y + 4 + wave, 4, 6);
    ctx.fillStyle = C.gem;
    ctx.fillRect(x + 8, y + 5 + wave, 2, 2);
    ctx.fillRect(x + 12, y + 5 + wave, 2, 2);
    ctx.fillRect(x + 16, y + 5 + wave, 2, 2);
  }

  // Frames in images/mascot-run.png: idle, 4 run steps, jump, fall
  const FW = 15;
  const FH = 23;
  let runTick = 0;

  function playerFrame(p) {
    if (!p.onGround) return p.vy < 0 ? 5 : 6;
    if (Math.abs(p.vx) > 0.3) {
      runTick += Math.abs(p.vx);
      return 1 + (Math.floor(runTick / 7) % 4);
    }
    runTick = 0;
    return 0;
  }

  function drawPlayer() {
    const p = player;
    const frame = p.frame || 0;
    if (hurtTimer > 0 && Math.floor(hurtTimer / 4) % 2 === 0) return; // blink after a hit
    // Squash and stretch, in whole pixels
    let w = FW;
    let h = FH;
    if (p.squash > 0) { w += 3; h -= 3; }
    if (p.squash < 0) { w -= 2; h += 3; }
    const x = Math.round(p.x - camX + p.w / 2 - w / 2);
    const y = Math.round(p.y + p.h - h + 1);
    const src = runSheet.complete && runSheet.naturalWidth ? runSheet : null;
    ctx.save();
    if (p.face < 0) {
      ctx.translate(x + w, y);
      ctx.scale(-1, 1);
    } else {
      ctx.translate(x, y);
    }
    if (src) ctx.drawImage(src, frame * FW, 0, FW, FH, 0, 0, w, h);
    else if (sprite.naturalWidth) ctx.drawImage(sprite, 0, 0, w, h);
    ctx.restore();
  }

  function text(str, x, y, size, align) {
    ctx.font = `${size}px Silkscreen, monospace`;
    ctx.textAlign = align || "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#0c0818";
    ctx.fillText(str, x + 1, y + 1);
    ctx.fillStyle = C.text;
    ctx.fillText(str, x, y);
  }

  let shownGems = -1;

  function drawHud() {
    if (shownGems !== gemCount) {
      shownGems = gemCount;
      overlay.querySelector(".xp-status-gems").textContent = `${gemCount} of ${gemTotal} gems`;
    }
    drawGem(6, 6);
    text(`${gemCount}/${gemTotal}`, 18, 5, 8);
    if (sprite.naturalWidth) for (let i = 0; i < lives; i++) ctx.drawImage(sprite, VIEW_W - 16 - i * 14, 3, 10, 14);
  }

  function panel(lines) {
    ctx.fillStyle = "rgba(12, 8, 24, 0.82)";
    ctx.fillRect(40, 44, VIEW_W - 80, 92);
    ctx.fillStyle = C.blockLight;
    ctx.fillRect(40, 44, VIEW_W - 80, 2);
    ctx.fillRect(40, 134, VIEW_W - 80, 2);
    lines.forEach((l, i) => text(l.t, VIEW_W / 2, 56 + i * 18, l.s || 8, "center"));
  }

  function draw() {
    drawBackground();
    drawTiles();
    const cx = Math.round(camX);

    gems.forEach((g) => {
      if (!g.taken) drawGem(g.x - cx, g.y + (Math.floor((ticks + g.phase * 8) / 16) % 2));
    });
    enemies.forEach((e) => drawBlob(e, Math.round(e.x) - cx));
    drawFlag(flag.x - cx);
    drawPlayer();

    particles.forEach((q) => {
      ctx.fillStyle = q.color;
      ctx.fillRect(Math.round(q.x - cx), Math.round(q.y), 2, 2);
    });

    drawHud();

    const touch = window.matchMedia("(pointer: coarse)").matches;
    const go = touch ? "tap jump to start" : "press space to start";
    if (state === "title") {
      panel([
        { t: "n0isy run", s: 16 },
        { t: "collect gems. stomp the glitches." },
        { t: "reach the beacon." },
        { t: go },
      ]);
    } else if (state === "win") {
      panel([
        { t: "level clear", s: 16 },
        { t: `gems ${gemCount} of ${gemTotal}` },
        { t: `time ${Math.round(playTime / 60)}s` },
        { t: touch ? "tap jump to play again" : "space to play again" },
      ]);
    } else if (state === "over") {
      panel([
        { t: "game over", s: 16 },
        { t: `gems ${gemCount} of ${gemTotal}` },
        { t: "" },
        { t: touch ? "tap jump to try again" : "space to try again" },
      ]);
    }
  }

  // ---------- Loop with a fixed 60 updates per second ----------

  let last = 0;
  let acc = 0;
  const STEP = 1000 / 60;

  function loop(now) {
    if (!running) return;
    acc += Math.min(now - last, 100);
    last = now;
    if (help && !help.hidden) acc = 0; // paused while help is open
    while (acc >= STEP) {
      update();
      updateParticles();
      acc -= STEP;
    }
    try {
      if (sprite.complete && sprite.naturalWidth) draw();
    } catch (err) {
      console.warn("N0isy run frame failed", err); // keep the game going
    }
    frameId = requestAnimationFrame(loop);
  }
})();
