// Moving purple gradient behind every page and behind the secret game.
// Plain WebGL port of the Velaris React component: three layers of simplex noise
// blend four colors, with a soft glow in the middle and a little film grain.
// It draws at low resolution (the gradient is soft anyway), stops when it is off
// screen or the tab is hidden, and stays still for people who turn off motion.
// window.createVelaris(element, options) adds it to any element.

(function () {
  const vertexSource = `
    attribute vec2 position;
    varying vec2 vUv;
    void main() {
      vUv = position * 0.5 + 0.5;
      gl_Position = vec4(position, 0.0, 1.0);
    }
  `;

  const fragmentSource = `
    precision highp float;
    varying vec2 vUv;

    uniform vec2  u_resolution;
    uniform float u_time;
    uniform float u_grain;
    uniform vec3  u_colors[4];
    uniform vec3  u_bg;
    uniform float u_edge; // how dark the edges get, 0.2 in the dark theme

    vec3 permute(vec3 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }

    float snoise(vec2 v) {
      const vec4 C = vec4(0.211324865405187, 0.366025403784439,
                         -0.577350269189626, 0.024390243902439);
      vec2 i  = floor(v + dot(v, C.yy));
      vec2 x0 = v - i + dot(i, C.xx);
      vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
      vec4 x12 = x0.xyxy + C.xxzz;
      x12.xy -= i1;
      i = mod(i, 289.0);
      vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
      vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
      m = m * m;
      m = m * m;
      vec3 x = 2.0 * fract(p * C.www) - 1.0;
      vec3 h = abs(x) - 0.5;
      vec3 ox = floor(x + 0.5);
      vec3 a0 = x - ox;
      m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
      vec3 g;
      g.x  = a0.x * x0.x + h.x * x0.y;
      g.yz = a0.yz * x12.xz + h.yz * x12.yw;
      return 130.0 * dot(m, g);
    }

    void main() {
      vec2 uv = vUv;
      vec2 p = uv - 0.5;
      p.x *= u_resolution.x / u_resolution.y;

      float t = u_time * 0.1;
      float n1 = snoise(p * 0.4 + vec2(t * 0.2, -t * 0.3));
      float n2 = snoise(p * 0.55 + vec2(-t * 0.15, t * 0.25) + n1 * 0.25);
      float n3 = snoise(p * 0.75 + vec2(t * 0.1, -t * 0.2) + n2 * 0.2);

      vec3 col = u_bg;
      float dist = length(p) * 1.5;
      float vignette = 1.0 - smoothstep(0.3, 1.2, dist);

      col = mix(col, u_colors[0], smoothstep(-0.2, 0.5, n1) * 0.85);
      col = mix(col, u_colors[1], smoothstep(-0.1, 0.6, n2) * 0.7);
      col = mix(col, u_colors[2], smoothstep(-0.3, 0.4, n3) * 0.6);
      col = mix(col, u_colors[3], smoothstep(0.0, 0.7, n1 * n2) * 0.5);

      col += u_colors[1] * smoothstep(0.8, 0.0, dist) * 0.3;
      col = mix(col * u_edge, col, vignette);

      float grain = fract(sin(dot(uv, vec2(12.9898, 78.233))) * 43758.5453 + u_time);
      col += (grain - 0.5) * u_grain * 0.1;

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  // Site purples. The light theme uses pale lilac so the dark text stays readable.
  const THEMES = {
    dark: { bg: "#0b0716", colors: ["#3b1a7a", "#5b21b6", "#22104a", "#0b0716"], edge: 0.2 },
    light: { bg: "#f4f0fc", colors: ["#e4d9fb", "#cbb8f7", "#efe8fd", "#f4f0fc"], edge: 0.96 },
  };

  function hexToRgb(hex) {
    const h = hex.replace("#", "");
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  }

  function createVelaris(container, options) {
    const opts = Object.assign({ speed: 2.0, grain: 0.3, scale: 0.5, theme: null }, options);

    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl", { antialias: false, alpha: false });
    if (!gl) {
      container.classList.add("velaris-still"); // plain CSS gradient instead
      return;
    }
    container.appendChild(canvas);

    const compile = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    };
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, vertexSource));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragmentSource));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      canvas.remove();
      container.classList.add("velaris-still");
      return;
    }
    gl.useProgram(program);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "position");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    const u = {};
    ["u_resolution", "u_time", "u_grain", "u_colors", "u_bg", "u_edge"].forEach(
      (name) => (u[name] = gl.getUniformLocation(program, name))
    );
    gl.uniform1f(u.u_grain, opts.grain);

    function applyTheme() {
      const name = opts.theme || (document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark");
      const theme = Object.assign({}, THEMES[name], opts.colors ? { colors: opts.colors } : {});
      gl.uniform3fv(u.u_bg, hexToRgb(theme.bg));
      gl.uniform3fv(u.u_colors, new Float32Array(theme.colors.flatMap(hexToRgb)));
      gl.uniform1f(u.u_edge, theme.edge);
    }

    // Half resolution is enough for a soft gradient and much lighter on laptops and phones
    function resize() {
      canvas.width = Math.max(1, Math.round(container.clientWidth * opts.scale));
      canvas.height = Math.max(1, Math.round(container.clientHeight * opts.scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(u.u_resolution, canvas.width, canvas.height);
    }

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let onScreen = true;
    let frame = null;

    function draw(t) {
      gl.uniform1f(u.u_time, t * 0.001 * opts.speed);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    // The gradient moves slowly, so about 30 frames a second is plenty and saves power
    let last = 0;
    function loop(t) {
      if (t - last > 30) {
        draw(t);
        last = t;
      }
      frame = onScreen && !document.hidden ? requestAnimationFrame(loop) : null;
    }

    function start() {
      if (calm) draw(8000); // one still frame
      else if (!frame && onScreen && !document.hidden) frame = requestAnimationFrame(loop);
    }

    new IntersectionObserver((entries) => {
      onScreen = entries[0].isIntersecting;
      start();
    }).observe(container);

    document.addEventListener("visibilitychange", start);

    new ResizeObserver(() => {
      resize();
      draw(performance.now());
    }).observe(container);

    new MutationObserver(() => {
      applyTheme();
      draw(performance.now());
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    applyTheme();
    resize();
    start();
  }

  window.createVelaris = createVelaris;
  // The page background covers the whole window, so it draws at an even lower resolution
  document.querySelectorAll(".velaris").forEach((el) =>
    createVelaris(el, el.classList.contains("page-bg") ? { scale: 0.35 } : {})
  );
})();
