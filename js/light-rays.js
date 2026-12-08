// Light rays in the hero background.
// Plain WebGL port of a React LightRays component, made softer and purple.
// It pauses when the hero is off screen and stays still for people who turn off motion.
// window.createLightRays(element, options) also puts the rays behind the secret game.

(function () {
  function createLightRays(container, options) {
    const opts = options || {};

    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false });
    if (!gl) return; // Old browser, the page still looks fine without it
    container.appendChild(canvas);

    // Settings for each theme. Light theme is even softer.
    const THEMES = {
      dark: { color: [0.62, 0.45, 1.0], intensity: opts.intensity || 0.55 },
      light: { color: [0.43, 0.16, 0.85], intensity: 0.28 },
    };

    const SETTINGS = {
      speed: 0.8,
      spread: 0.9,
      length: 1.4,
      fade: 1.0,
      mouseInfluence: 0.12,
      noise: 0.04,
      distortion: 0.05,
    };

    const vertexSource = `
      attribute vec2 position;
      void main() {
        gl_Position = vec4(position, 0.0, 1.0);
      }
    `;

    const fragmentSource = `
      precision highp float;
      uniform float iTime;
      uniform vec2 iResolution;
      uniform vec2 rayPos;
      uniform vec2 rayDir;
      uniform vec3 raysColor;
      uniform float raysSpeed;
      uniform float lightSpread;
      uniform float rayLength;
      uniform float fadeDistance;
      uniform vec2 mousePos;
      uniform float mouseInfluence;
      uniform float noiseAmount;
      uniform float distortion;
      uniform float intensity;

      float noise(vec2 st) {
        return fract(sin(dot(st, vec2(12.9898, 78.233))) * 43758.5453123);
      }

      float rayStrength(vec2 source, vec2 refDir, vec2 coord, float seedA, float seedB, float speed) {
        vec2 toCoord = coord - source;
        float cosAngle = dot(normalize(toCoord), refDir);
        float d = distortion * sin(iTime * 1.5 + length(toCoord) * 0.005);
        float angle = cosAngle + d;

        float spread = pow(max(angle, 0.0), 1.0 / max(lightSpread, 0.001));
        float dist = length(toCoord);
        float maxDist = max(iResolution.x, iResolution.y) * rayLength;
        float lengthFalloff = clamp((maxDist - dist) / maxDist, 0.0, 1.0);
        float fadeLen = fadeDistance * max(iResolution.x, iResolution.y);
        float fadeFalloff = clamp((fadeLen - dist) / fadeLen, 0.0, 1.0);

        float base = clamp(
          (0.5 + 0.2 * sin(angle * seedA + iTime * speed)) +
          (0.3 + 0.2 * cos(-angle * seedB + iTime * speed * 0.8)),
          0.0, 1.0
        );
        return base * lengthFalloff * fadeFalloff * spread;
      }

      void main() {
        vec2 coord = gl_FragCoord.xy;
        vec2 dir = normalize(rayDir);
        vec2 mouseDir = normalize(mousePos * iResolution - rayPos);
        dir = normalize(mix(dir, mouseDir, mouseInfluence));

        float r1 = rayStrength(rayPos, dir, coord, 45.2, 31.4, 0.8 * raysSpeed);
        float r2 = rayStrength(rayPos, dir, coord, 28.5, 19.8, 1.2 * raysSpeed);
        float r3 = rayStrength(rayPos, dir, coord, 12.1, 56.2, 0.5 * raysSpeed);

        float combined = pow(r1 * 0.4 + r2 * 0.4 + r3 * 0.2, 0.7) * intensity;

        float n = noise(coord * 0.01 + iTime * 0.05);
        combined *= 1.0 - noiseAmount + noiseAmount * n;

        gl_FragColor = vec4(raysColor * combined, combined);
      }
    `;

    function compile(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    }

    const program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, vertexSource));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragmentSource));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);

    // One big triangle that covers the whole canvas
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "position");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    const u = {};
    [
      "iTime", "iResolution", "rayPos", "rayDir", "raysColor", "raysSpeed", "lightSpread",
      "rayLength", "fadeDistance", "mousePos", "mouseInfluence", "noiseAmount", "distortion", "intensity",
    ].forEach((name) => (u[name] = gl.getUniformLocation(program, name)));

    gl.uniform1f(u.raysSpeed, SETTINGS.speed);
    gl.uniform1f(u.lightSpread, SETTINGS.spread);
    gl.uniform1f(u.rayLength, SETTINGS.length);
    gl.uniform1f(u.fadeDistance, SETTINGS.fade);
    gl.uniform1f(u.mouseInfluence, SETTINGS.mouseInfluence);
    gl.uniform1f(u.noiseAmount, SETTINGS.noise);
    gl.uniform1f(u.distortion, SETTINGS.distortion);
    gl.uniform2f(u.rayDir, 0, -1); // Rays point down from the top

    function applyTheme() {
      const theme = opts.theme || (document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark");
      gl.uniform3fv(u.raysColor, THEMES[theme].color);
      gl.uniform1f(u.intensity, THEMES[theme].intensity);
    }

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = container.clientWidth * dpr;
      const h = container.clientHeight * dpr;
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
      gl.uniform2f(u.iResolution, w, h);
      // Source sits a bit above the top center. WebGL counts y from the bottom.
      gl.uniform2f(u.rayPos, 0.5 * w, 1.2 * h);
    }

    // Mouse position, smoothed so the rays drift slowly
    const mouse = { x: 0.5, y: 0.5 };
    const smooth = { x: 0.5, y: 0.5 };
    window.addEventListener("mousemove", (e) => {
      const r = container.getBoundingClientRect();
      mouse.x = (e.clientX - r.left) / r.width;
      mouse.y = (e.clientY - r.top) / r.height;
    });

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let visible = true;
    let frame = null;

    function draw(t) {
      smooth.x += (mouse.x - smooth.x) * 0.04;
      smooth.y += (mouse.y - smooth.y) * 0.04;
      gl.uniform2f(u.mousePos, smooth.x, 1.0 - smooth.y);
      gl.uniform1f(u.iTime, t * 0.001);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function loop(t) {
      draw(t);
      frame = visible ? requestAnimationFrame(loop) : null;
    }

    function start() {
      if (calm) {
        draw(4000); // One still frame, no movement
      } else if (!frame) {
        frame = requestAnimationFrame(loop);
      }
    }

    // Stop drawing when the hero scrolls out of view
    new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
      if (visible) start();
    }).observe(container);

    // Follow the theme switch
    new MutationObserver(() => {
      applyTheme();
      if (calm) draw(4000);
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    // Follow the size of the container, also when it appears after being hidden
    new ResizeObserver(() => {
      resize();
      if (calm) draw(4000);
    }).observe(container);

    applyTheme();
    resize();
    start();
  }

  window.createLightRays = createLightRays;
  document.querySelectorAll(".light-rays").forEach((el) => createLightRays(el));
})();
