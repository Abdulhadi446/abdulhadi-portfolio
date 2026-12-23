/* ============================================================
   fx/gateway-gl.js  -  index.html WebGL signature
   Raw WebGL, no libraries, no network:
     1. perspective "signal pool"  - a receding floor of caustic
        filaments, warped by fbm, rippling under the pointer
     2. two nested wireframe icosahedra - a floating 3D core
   Listens for the 'tracktune' event from fx/gateway.js to adopt
   each role's accent and energy. Bot / reduced-motion / no-WebGL
   visitors never get a canvas.
   ============================================================ */
(() => {
  'use strict';
  if (window.__isBot || document.documentElement.classList.contains('bot')) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const gateway = document.getElementById('gateway');
  if (!gateway) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'gw-gl';
  canvas.setAttribute('aria-hidden', 'true');
  gateway.prepend(canvas);

  const gl = canvas.getContext('webgl', {
    antialias: true,
    alpha: false,
    depth: false,
    powerPreference: 'high-performance'
  });
  if (!gl) { canvas.remove(); return; }

  const coarse = matchMedia('(pointer: coarse)').matches;

  /* ---------- state ---------- */
  const state = {
    accent: [0.29, 0.87, 0.50],   // green
    tension: 0.25,
    pointer: [0.5, 0.5],
    smooth: [0.5, 0.5],
    accentNow: [0.29, 0.87, 0.50],
    tensionNow: 0.25
  };
  document.addEventListener('tracktune', event => {
    const detail = event.detail || {};
    if (Array.isArray(detail.rgb)) state.accent = detail.rgb;
    if (typeof detail.tension === 'number') state.tension = detail.tension;
  });

  addEventListener('pointermove', event => {
    state.pointer[0] = event.clientX / innerWidth;
    state.pointer[1] = 1 - event.clientY / innerHeight;
  }, { passive: true });

  /* ---------- GL helpers ---------- */
  const compile = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn('gateway-gl: shader', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  };
  const program = (vertexSource, fragmentSource) => {
    const vs = compile(gl.VERTEX_SHADER, vertexSource);
    const fs = compile(gl.FRAGMENT_SHADER, fragmentSource);
    if (!vs || !fs) return null;
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      console.warn('gateway-gl: link', gl.getProgramInfoLog(p));
      return null;
    }
    return p;
  };
  const uniforms = p => {
    const map = {};
    const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(p, i);
      map[info.name] = gl.getUniformLocation(p, info.name);
    }
    return map;
  };

  /* ---------- pass 1: the pool ---------- */
  const POOL_VS = `
    attribute vec2 aPos;
    void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
  `;
  const POOL_FS = `
    precision highp float;
    uniform vec2 uRes;
    uniform float uTime;
    uniform vec2 uPointer;
    uniform vec3 uAccent;
    uniform float uTension;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
    }
    float fbm(vec2 p) {
      float v = 0.0, a = 0.5;
      for (int i = 0; i < 4; i++) {
        v += a * noise(p);
        p = p * 2.02 + 17.3;
        a *= 0.5;
      }
      return v;
    }

    void main() {
      vec2 uv = gl_FragCoord.xy / uRes;

      // pointer ripple in screen space
      vec2 d = uv - uPointer;
      float dist = length(d);
      uv += normalize(d + 1e-5) * sin(dist * 38.0 - uTime * 3.5) * exp(-dist * 7.0) * 0.012;

      vec3 col = vec3(0.031, 0.035, 0.043);   // page background
      float horizon = 0.72;
      float y = uv.y;

      if (y < horizon) {
        float depth = horizon - y;
        float z = min(1.0 / (depth + 0.045), 26.0);

        // floor plane in perspective
        vec2 p = vec2((uv.x - 0.5) * z * 1.5, z * 0.55);
        float t = uTime * (0.05 + uTension * 0.11);

        // domain warp
        vec2 q = vec2(
          fbm(p * 0.30 + t * 0.55),
          fbm(p * 0.30 + vec2(4.7, 1.3) - t * 0.38)
        );
        float h = fbm(p * 0.40 + q * 1.15 + t);

        // caustic filaments: two sets of warped level-set bands
        float bandA = abs(fract(h * 2.7 + q.x * 0.45) - 0.5) * 2.0;
        float caustic = pow(1.0 - bandA, 7.0);
        float bandB = abs(fract(h * 4.2 - q.y * 0.55 + 0.3) - 0.5) * 2.0;
        caustic += pow(1.0 - bandB, 9.0) * 0.55;

        // fade toward the horizon and the page edges
        float fade = smoothstep(0.0, 0.20, depth) * smoothstep(0.0, 0.22, y);
        fade *= smoothstep(0.0, 0.08, uv.x) * smoothstep(1.0, 0.92, uv.x);
        float lightDepth = exp(-z * 0.055);

        vec3 tint = mix(uAccent, vec3(1.0), 0.22);
        col += tint * caustic * fade * lightDepth * (0.30 + uTension * 0.55);
        col += uAccent * pow(h, 3.0) * fade * 0.045;
      }

      // vignette
      col *= 1.0 - smoothstep(0.35, 0.95, length(uv - vec2(0.5, 0.42))) * 0.55;
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  /* ---------- pass 2: the wireframe core ---------- */
  const CORE_VS = `
    attribute vec3 aPos;
    uniform mat4 uProj;
    uniform mat4 uModel;
    varying float vDepth;
    void main() {
      vec4 view = uModel * vec4(aPos, 1.0);
      vDepth = -view.z;
      gl_Position = uProj * view;
    }
  `;
  const CORE_FS = `
    precision mediump float;
    uniform vec3 uAccent;
    uniform float uAlpha;
    varying float vDepth;
    void main() {
      float fade = smoothstep(9.0, 3.0, vDepth);
      gl_FragColor = vec4(uAccent, fade * uAlpha);
    }
  `;

  const poolProgram = program(POOL_VS, POOL_FS);
  const coreProgram = program(CORE_VS, CORE_FS);
  if (!poolProgram || !coreProgram) { canvas.remove(); return; }
  const poolU = uniforms(poolProgram);
  const coreU = uniforms(coreProgram);

  // full-screen triangle
  const tri = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, tri);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const triPos = gl.getAttribLocation(poolProgram, 'aPos');
  gl.enableVertexAttribArray(triPos);
  gl.vertexAttribPointer(triPos, 2, gl.FLOAT, false, 0, 0);

  /* ---------- icosahedron geometry ---------- */
  const PHI = (1 + Math.sqrt(5)) / 2;
  const raw = [
    [-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0],
    [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI],
    [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1]
  ];
  const verts = raw.map(v => {
    const len = Math.hypot(...v);
    return v.map(c => c / len);
  });
  let minDistance = Infinity;
  for (let i = 0; i < verts.length; i++) {
    for (let j = i + 1; j < verts.length; j++) {
      const d = Math.hypot(verts[i][0] - verts[j][0], verts[i][1] - verts[j][1], verts[i][2] - verts[j][2]);
      if (d < minDistance) minDistance = d;
    }
  }
  const lines = [];
  for (let i = 0; i < verts.length; i++) {
    for (let j = i + 1; j < verts.length; j++) {
      const d = Math.hypot(verts[i][0] - verts[j][0], verts[i][1] - verts[j][1], verts[i][2] - verts[j][2]);
      if (d <= minDistance * 1.05) lines.push(...verts[i], ...verts[j]);
    }
  }
  const core = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, core);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(lines), gl.STATIC_DRAW);
  const corePos = gl.getAttribLocation(coreProgram, 'aPos');
  const edgeVertices = lines.length / 3;

  /* ---------- matrices ---------- */
  const perspective = (fov, aspect, near, far) => {
    const f = 1 / Math.tan(fov / 2);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) / (near - far), -1,
      0, 0, (2 * far * near) / (near - far), 0
    ]);
  };
  const multiply = (a, b) => {
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        let sum = 0;
        for (let k = 0; k < 4; k++) sum += a[k * 4 + r] * b[c * 4 + k];
        out[c * 4 + r] = sum;
      }
    }
    return out;
  };
  const translation = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
  const rotationX = angle => {
    const c = Math.cos(angle), s = Math.sin(angle);
    return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]);
  };
  const rotationY = angle => {
    const c = Math.cos(angle), s = Math.sin(angle);
    return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
  };
  const scaling = s => new Float32Array([s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1]);

  /* ---------- sizing ---------- */
  let width = 1, height = 1, dpr = 1;
  const resize = () => {
    const rect = gateway.getBoundingClientRect();
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    if (coarse) dpr = Math.min(dpr, 1);
    const maxPixels = 2400000;
    if (width * height * dpr * dpr > maxPixels) dpr = Math.sqrt(maxPixels / (width * height));
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
  };
  resize();
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(gateway);
  else addEventListener('resize', resize);

  /* ---------- frame ---------- */
  const started = performance.now();
  let raf = 0;
  let running = false;

  const frame = now => {
    raf = requestAnimationFrame(frame);
    const time = (now - started) / 1000;

    state.smooth[0] += (state.pointer[0] - state.smooth[0]) * 0.06;
    state.smooth[1] += (state.pointer[1] - state.smooth[1]) * 0.06;
    for (let i = 0; i < 3; i++) {
      state.accentNow[i] += (state.accent[i] - state.accentNow[i]) * 0.05;
    }
    state.tensionNow += (state.tension - state.tensionNow) * 0.05;

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.BLEND);

    /* pool */
    gl.useProgram(poolProgram);
    gl.uniform2f(poolU.uRes, canvas.width, canvas.height);
    gl.uniform1f(poolU.uTime, time);
    gl.uniform2f(poolU.uPointer, state.smooth[0], state.smooth[1]);
    gl.uniform3f(poolU.uAccent, state.accentNow[0], state.accentNow[1], state.accentNow[2]);
    gl.uniform1f(poolU.uTension, state.tensionNow);
    gl.bindBuffer(gl.ARRAY_BUFFER, tri);
    gl.enableVertexAttribArray(triPos);
    gl.vertexAttribPointer(triPos, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    /* wireframe core */
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.useProgram(coreProgram);
    gl.bindBuffer(gl.ARRAY_BUFFER, core);
    gl.enableVertexAttribArray(corePos);
    gl.vertexAttribPointer(corePos, 3, gl.FLOAT, false, 0, 0);

    const aspect = canvas.width / canvas.height;
    const proj = perspective(Math.PI / 4, aspect, 0.1, 100);
    gl.uniformMatrix4fv(coreU.uProj, false, proj);
    gl.uniform3f(coreU.uAccent, state.accentNow[0], state.accentNow[1], state.accentNow[2]);

    const wide = aspect > 1.1;
    if (wide) {
      const orbit = translation(1.15, 0.55, -5.0);
      const px = (state.smooth[0] - 0.5) * 2;
      const py = (state.smooth[1] - 0.5) * 2;

      const spin = time * (0.18 + state.tensionNow * 0.30);
      const modelA = multiply(orbit, multiply(
        rotationY(spin + px * 0.5),
        multiply(rotationX(0.35 + py * 0.35 + Math.sin(time * 0.2) * 0.1), scaling(0.92))
      ));
      gl.uniformMatrix4fv(coreU.uModel, false, modelA);
      gl.uniform1f(coreU.uAlpha, 0.52);
      gl.drawArrays(gl.LINES, 0, edgeVertices);

      const modelB = multiply(orbit, multiply(
        rotationY(-spin * 0.6 + 1.1),
        multiply(rotationX(-0.2 + Math.sin(time * 0.14) * 0.15), scaling(1.55))
      ));
      gl.uniformMatrix4fv(coreU.uModel, false, modelB);
      gl.uniform1f(coreU.uAlpha, 0.16);
      gl.drawArrays(gl.LINES, 0, edgeVertices);
    }
  };

  const start = () => {
    if (running || document.hidden) return;
    running = true;
    raf = requestAnimationFrame(frame);
  };
  const stop = () => {
    running = false;
    cancelAnimationFrame(raf);
    raf = 0;
  };

  const waitForGateway = () => {
    if (gateway.classList.contains('show')) { start(); return; }
    const observer = new MutationObserver(() => {
      if (!gateway.classList.contains('show')) return;
      observer.disconnect();
      start();
    });
    observer.observe(gateway, { attributes: true, attributeFilter: ['class'] });
  };
  waitForGateway();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else if (gateway.classList.contains('show')) start();
  });
})();
