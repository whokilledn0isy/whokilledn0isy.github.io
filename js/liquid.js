// Liquid background for the home page hero.
// A small fluid simulation in plain WebGL 2, based on the idea of a React LiquidEther component.
// The mouse pushes the liquid. When you stop moving, a slow automatic cursor keeps it alive.
// It runs at low resolution, sleeps after 10 seconds without the mouse, pauses when hidden,
// and stays off for people who turn off motion.

(function () {
  const container = document.querySelector(".liquid");
  if (!container) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl || !gl.getExtension("EXT_color_buffer_float")) return; // Page looks fine without it
  container.appendChild(canvas);

  const SETTINGS = {
    resolution: 0.25, // simulation size compared to the screen
    pressureIterations: 20,
    velocityFade: 0.985,
    mouseForce: 18,
    cursorSize: 0.06, // radius as a share of the hero height
    autoSpeed: 0.45,
    idleDelay: 2500, // ms without mouse movement before the auto cursor starts
    sleepAfter: 10000, // ms without mouse movement before the liquid settles and stops
    fadeTime: 3000, // ms the liquid gets to calm down before drawing stops
  };

  // Colors from the site palette, from slow to fast liquid
  const THEMES = {
    dark: { colors: [[0.23, 0.07, 0.55], [0.49, 0.23, 0.93], [0.77, 0.71, 0.99]], strength: 0.6 },
    light: { colors: [[0.55, 0.36, 0.96], [0.43, 0.16, 0.85], [0.36, 0.13, 0.71]], strength: 0.35 },
  };

  // ---------- Shaders ----------

  const vert = `#version 300 es
    in vec2 position;
    out vec2 uv;
    void main() {
      uv = position * 0.5 + 0.5;
      gl_Position = vec4(position, 0.0, 1.0);
    }`;

  const header = `#version 300 es
    precision highp float;
    in vec2 uv;
    out vec4 outColor;
    uniform vec2 texel;
  `;

  const shaders = {
    advect: header + `
      uniform sampler2D velocity;
      uniform float dt;
      uniform float fade;
      void main() {
        vec2 v = texture(velocity, uv).xy;
        vec2 back = uv - v * dt * texel;
        outColor = vec4(texture(velocity, back).xy * fade, 0.0, 1.0);
      }`,

    splat: header + `
      uniform sampler2D velocity;
      uniform vec2 point;
      uniform vec2 force;
      uniform float radius;
      uniform float aspect;
      void main() {
        vec2 d = uv - point;
        d.x *= aspect;
        float k = exp(-dot(d, d) / (radius * radius));
        outColor = vec4(texture(velocity, uv).xy + force * k, 0.0, 1.0);
      }`,

    divergence: header + `
      uniform sampler2D velocity;
      void main() {
        float l = texture(velocity, uv - vec2(texel.x, 0.0)).x;
        float r = texture(velocity, uv + vec2(texel.x, 0.0)).x;
        float b = texture(velocity, uv - vec2(0.0, texel.y)).y;
        float t = texture(velocity, uv + vec2(0.0, texel.y)).y;
        outColor = vec4(0.5 * (r - l + t - b), 0.0, 0.0, 1.0);
      }`,

    pressure: header + `
      uniform sampler2D pressure;
      uniform sampler2D divergence;
      void main() {
        float l = texture(pressure, uv - vec2(texel.x, 0.0)).x;
        float r = texture(pressure, uv + vec2(texel.x, 0.0)).x;
        float b = texture(pressure, uv - vec2(0.0, texel.y)).x;
        float t = texture(pressure, uv + vec2(0.0, texel.y)).x;
        float div = texture(divergence, uv).x;
        outColor = vec4((l + r + b + t - div) * 0.25, 0.0, 0.0, 1.0);
      }`,

    gradient: header + `
      uniform sampler2D pressure;
      uniform sampler2D velocity;
      void main() {
        float l = texture(pressure, uv - vec2(texel.x, 0.0)).x;
        float r = texture(pressure, uv + vec2(texel.x, 0.0)).x;
        float b = texture(pressure, uv - vec2(0.0, texel.y)).x;
        float t = texture(pressure, uv + vec2(0.0, texel.y)).x;
        vec2 v = texture(velocity, uv).xy - 0.5 * vec2(r - l, t - b);
        outColor = vec4(v, 0.0, 1.0);
      }`,

    display: header + `
      uniform sampler2D velocity;
      uniform vec3 c0;
      uniform vec3 c1;
      uniform vec3 c2;
      uniform float strength;
      void main() {
        float speed = clamp(length(texture(velocity, uv).xy) / 90.0, 0.0, 1.0);
        vec3 color = speed < 0.5 ? mix(c0, c1, speed * 2.0) : mix(c1, c2, speed * 2.0 - 1.0);
        float a = smoothstep(0.0, 1.0, speed) * strength;
        // Keep it calmer in the middle, where the name and text sit
        float fromText = length((uv - vec2(0.5, 0.5)) * vec2(1.0, 1.6));
        a *= mix(0.3, 1.0, smoothstep(0.12, 0.45, fromText));
        outColor = vec4(color * a, a);
      }`,
  };

  // ---------- WebGL helpers ----------

  function compile(type, source) {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    return s;
  }

  const vs = compile(gl.VERTEX_SHADER, vert);
  const programs = {};
  for (const name in shaders) {
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, shaders[name]));
    gl.bindAttribLocation(p, 0, "position");
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return;
    const uniforms = {};
    const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(p, i);
      uniforms[info.name] = gl.getUniformLocation(p, info.name);
    }
    programs[name] = { p, u: uniforms };
  }

  // One triangle that covers the screen
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  function target(w, h) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fbo };
  }

  function pair(w, h) {
    return { read: target(w, h), write: target(w, h), swap() { [this.read, this.write] = [this.write, this.read]; } };
  }

  let simW, simH, velocity, pressure, divergence;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = container.clientWidth * dpr;
    canvas.height = container.clientHeight * dpr;
    simW = Math.max(32, Math.round(container.clientWidth * SETTINGS.resolution));
    simH = Math.max(32, Math.round(container.clientHeight * SETTINGS.resolution));
    velocity = pair(simW, simH);
    pressure = pair(simW, simH);
    divergence = target(simW, simH);
  }

  function run(name, output, setup) {
    const prog = programs[name];
    gl.useProgram(prog.p);
    gl.uniform2f(prog.u.texel, 1 / simW, 1 / simH);
    let unit = 0;
    setup(prog.u, (uniform, tex) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(uniform, unit++);
    });
    if (output) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, output.fbo);
      gl.viewport(0, 0, simW, simH);
    } else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // ---------- Mouse and auto cursor ----------

  // Start with the auto cursor, as if the mouse just stopped
  const pointer = { x: 0.5, y: 0.5, lastMove: performance.now() - SETTINGS.idleDelay };
  const auto = { x: 0.5, y: 0.5, tx: 0.3, ty: 0.6 };

  window.addEventListener("pointermove", (e) => {
    const r = container.getBoundingClientRect();
    pointer.x = (e.clientX - r.left) / r.width;
    pointer.y = 1 - (e.clientY - r.top) / r.height;
    pointer.lastMove = performance.now();
    start(); // wake up if the liquid was asleep
  });

  function cursor(now, dt) {
    const idle = now - pointer.lastMove;
    if (idle > SETTINGS.sleepAfter) return null; // no more pushing, let it settle
    if (idle < SETTINGS.idleDelay) {
      auto.x = pointer.x;
      auto.y = pointer.y;
      return pointer;
    }
    // Drift toward a random spot, then pick a new one
    const dx = auto.tx - auto.x;
    const dy = auto.ty - auto.y;
    if (Math.hypot(dx, dy) < 0.05) {
      auto.tx = 0.15 + Math.random() * 0.7;
      auto.ty = 0.2 + Math.random() * 0.6;
    }
    const step = SETTINGS.autoSpeed * dt;
    const len = Math.hypot(dx, dy) || 1;
    auto.x += (dx / len) * step;
    auto.y += (dy / len) * step;
    return auto;
  }

  // ---------- Theme ----------

  let theme = THEMES.dark;
  function applyTheme() {
    theme = document.documentElement.getAttribute("data-theme") === "light" ? THEMES.light : THEMES.dark;
  }
  new MutationObserver(applyTheme).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });

  // ---------- Main loop ----------

  let last = performance.now();
  let prev = { x: 0.5, y: 0.5 };
  let frame = null;
  let onScreen = true;

  function step(now) {
    const dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;

    // After a long pause, stop drawing to save battery. Moving the mouse starts it again.
    if (now - pointer.lastMove > SETTINGS.sleepAfter + SETTINGS.fadeTime) {
      frame = null;
      return;
    }

    const c = cursor(now, dt) || prev;
    const fx = (c.x - prev.x) * simW * SETTINGS.mouseForce;
    const fy = (c.y - prev.y) * simH * SETTINGS.mouseForce;
    prev = { x: c.x, y: c.y };

    run("advect", velocity.write, (u, bind) => {
      bind(u.velocity, velocity.read.tex);
      gl.uniform1f(u.dt, dt);
      gl.uniform1f(u.fade, SETTINGS.velocityFade);
    });
    velocity.swap();

    if (fx || fy) {
      run("splat", velocity.write, (u, bind) => {
        bind(u.velocity, velocity.read.tex);
        gl.uniform2f(u.point, c.x, c.y);
        gl.uniform2f(u.force, fx, fy);
        gl.uniform1f(u.radius, SETTINGS.cursorSize);
        gl.uniform1f(u.aspect, simW / simH);
      });
      velocity.swap();
    }

    run("divergence", divergence, (u, bind) => bind(u.velocity, velocity.read.tex));

    for (let i = 0; i < SETTINGS.pressureIterations; i++) {
      run("pressure", pressure.write, (u, bind) => {
        bind(u.pressure, pressure.read.tex);
        bind(u.divergence, divergence.tex);
      });
      pressure.swap();
    }

    run("gradient", velocity.write, (u, bind) => {
      bind(u.pressure, pressure.read.tex);
      bind(u.velocity, velocity.read.tex);
    });
    velocity.swap();

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    run("display", null, (u, bind) => {
      bind(u.velocity, velocity.read.tex);
      gl.uniform3fv(u.c0, theme.colors[0]);
      gl.uniform3fv(u.c1, theme.colors[1]);
      gl.uniform3fv(u.c2, theme.colors[2]);
      gl.uniform1f(u.strength, theme.strength);
    });

    frame = requestAnimationFrame(step);
  }

  function start() {
    if (frame || !onScreen || document.hidden) return;
    last = performance.now();
    prev = { x: pointer.x, y: pointer.y }; // no jump when it wakes up
    frame = requestAnimationFrame(step);
  }

  function stop() {
    if (frame) cancelAnimationFrame(frame);
    frame = null;
  }

  new IntersectionObserver((entries) => {
    onScreen = entries[0].isIntersecting;
    onScreen ? start() : stop();
  }).observe(container);

  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
  window.addEventListener("resize", resize);

  applyTheme();
  resize();
  start();
})();
