// 《触摸时间：寒露·纸纹秋信》电影级多维纸雕打光与法线贴图引擎 v2
// 支持视频(<video>)与高清原画(<img>)双源实时渲染：
//   1. 三重切线空间法线贴图（3x3 Sobel 浮雕坡度 + 宣纸细帘纹 + 多频纤维凹凸）
//   2. 多向剧场打光（右上方斜射暖阳主光 + 左侧清凉青瓷天光背补 + 鼠标手提宫灯焦点聚光）
//   3. 次表面背光透射 + 纸切边菲涅尔逆光轮廓 + 透射体积晨光束（God-Ray Shafts）
//   4. 独立柔光浮尘金色微粒飘散层（Dust Motes）
(function () {
  const VS = `
    attribute vec2 a_pos;
    varying vec2 v_uv;
    void main() {
      v_uv = a_pos * 0.5 + 0.5;
      v_uv.y = 1.0 - v_uv.y;
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  const FS = `
    precision highp float;
    uniform sampler2D u_tex;
    uniform vec2 u_res;
    uniform vec2 u_light;
    uniform float u_time;
    uniform float u_intensity;
    varying vec2 v_uv;

    float luma(vec3 c) {
      return dot(c, vec3(0.299, 0.587, 0.114));
    }

    float hash21(vec2 p) {
      p = fract(p * vec2(127.1, 311.7));
      p += dot(p, p + 34.23);
      return fract(p.x * p.y);
    }

    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
        mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
        f.y
      );
    }

    float paperHeight(vec2 uv) {
      vec2 p = uv * vec2(380.0, 214.0);
      float n1 = vnoise(p);
      float n2 = vnoise(p * 2.9 + vec2(9.2, 4.7));
      float bambooGrain = vnoise(vec2(uv.x * 640.0, uv.y * 110.0));
      return n1 * 0.45 + n2 * 0.35 + bambooGrain * 0.20;
    }

    void main() {
      vec2 px = 1.0 / max(u_res, vec2(640.0, 360.0));
      vec3 base = texture2D(u_tex, v_uv).rgb;

      // 1. 强切线空间法线贴图（3x3 Sobel 浮雕坡度 + 连史宣纸微纤维凹凸）
      vec2 stepPx = px * 1.65;
      float tl = luma(texture2D(u_tex, v_uv + vec2(-stepPx.x, -stepPx.y)).rgb);
      float t  = luma(texture2D(u_tex, v_uv + vec2(     0.0, -stepPx.y)).rgb);
      float tr = luma(texture2D(u_tex, v_uv + vec2( stepPx.x, -stepPx.y)).rgb);
      float l  = luma(texture2D(u_tex, v_uv + vec2(-stepPx.x,       0.0)).rgb);
      float c  = luma(base);
      float r  = luma(texture2D(u_tex, v_uv + vec2( stepPx.x,       0.0)).rgb);
      float bl = luma(texture2D(u_tex, v_uv + vec2(-stepPx.x,  stepPx.y)).rgb);
      float b  = luma(texture2D(u_tex, v_uv + vec2(     0.0,  stepPx.y)).rgb);
      float br = luma(texture2D(u_tex, v_uv + vec2( stepPx.x,  stepPx.y)).rgb);

      float gx = (tr + 2.0 * r + br) - (tl + 2.0 * l + bl);
      float gy = (bl + 2.0 * b + br) - (tl + 2.0 * t + tr);

      float h0 = paperHeight(v_uv);
      float hx = paperHeight(v_uv + vec2(px.x * 1.7, 0.0)) - h0;
      float hy = paperHeight(v_uv + vec2(0.0, px.y * 1.7)) - h0;

      // 拉高法线立体深度感（剪纸层切边厚度非常显性）
      float reliefStrength = 3.85 * u_intensity;
      float grainStrength  = 0.85 * u_intensity;
      vec3 N = normalize(vec3(
        -gx * reliefStrength - hx * grainStrength,
        -gy * reliefStrength - hy * grainStrength,
        1.0
      ));
      float edgeMag = clamp(length(vec2(gx, gy)) * 1.35, 0.0, 1.0);

      // 2. 纸刀切边立体凹槽阴影与高亮锐化（强化多层叠纸厚度感）
      float avgNbr = (tl + t + tr + l + r + bl + b + br) / 8.0;
      float reliefContrast = clamp((c - avgNbr) * 0.56 * u_intensity, -0.15, 0.22);
      vec3 col = clamp(base + vec3(reliefContrast), 0.0, 1.0);

      // 明亮通透影调映射（消除灰暗闷感，抬升纸白与暖金透光）
      col = pow(col, vec3(0.84));
      col *= mix(vec3(1.0), vec3(1.16, 1.13, 1.07), u_intensity);

      // 3. 三点剧场照明体系（Ambient + Key Sun Spotlight + Cool Rim）
      // (a) 温润环境光底座（上方天空暖、下方山影微蓝清冽）
      vec3 hemiUp = vec3(1.12, 1.08, 0.98);
      vec3 hemiDn = vec3(0.88, 0.96, 1.06);
      vec3 envAmb = mix(hemiDn, hemiUp, clamp(0.5 + 0.5 * (-N.y) + (1.0 - v_uv.y) * 0.35, 0.0, 1.0));

      // (b) 右上角斜向暖金晨光主聚光（Key Sunlight）
      vec3 sunDir = normalize(vec3(0.56, -0.58, 0.58));
      float ndlSun = max(dot(N, sunDir), 0.0);

      // (c) 随鼠标手提宫灯游走的暖金聚焦点光源（高响应度可见灯影效果！）
      vec2 lampPos = u_light + vec2(sin(u_time * 0.65) * 0.025, cos(u_time * 0.5) * 0.018);
      vec3 toLamp = vec3((lampPos - v_uv) * vec2(1.777, 1.0), 0.42);
      float lampDist = length(toLamp);
      vec3 L = normalize(toLamp);
      float lampAtten = 1.0 / (1.0 + lampDist * lampDist * 2.1);
      float ndlLamp = max(dot(N, L), 0.0);

      // 刀刻纸边金粉高光（Blinn-Phong Specular）
      vec3 V = vec3(0.0, 0.0, 1.0);
      vec3 H = normalize(L + V);
      float specLamp = pow(max(dot(N, H), 0.0), 22.0) * (0.22 + edgeMag * 0.75) * lampAtten;
      vec3 Hsun = normalize(sunDir + V);
      float specSun  = pow(max(dot(N, Hsun), 0.0), 18.0) * (0.12 + edgeMag * 0.42);

      // 综合漫反射受光 + 法线高光
      col *= mix(vec3(1.0), envAmb * (0.86 + ndlSun * 0.32), 0.78 * u_intensity);
      col += base * vec3(1.08, 0.90, 0.62) * (ndlLamp * lampAtten * 0.42 * u_intensity);
      col += vec3(1.0, 0.93, 0.74) * ((specLamp * 0.46 + specSun * 0.24) * u_intensity);

      // 4. 乐清首饰龙加强背光（次表面暖透 + 纸切边金丝逆光钩边）
      vec3 bloom = vec3(0.0);
      vec2 offs[8];
      offs[0] = vec2( 5.0,  0.0); offs[1] = vec2(-5.0,  0.0);
      offs[2] = vec2( 0.0,  5.0); offs[3] = vec2( 0.0, -5.0);
      offs[4] = vec2(11.0, 11.0); offs[5] = vec2(-11.0, 11.0);
      offs[6] = vec2(11.0,-11.0); offs[7] = vec2(-11.0,-11.0);
      for (int i = 0; i < 8; i++) {
        vec3 s = texture2D(u_tex, v_uv + offs[i] * px).rgb;
        float sl = smoothstep(0.42, 0.96, luma(s));
        bloom += s * sl;
      }
      bloom /= 8.0;

      // 背光轮廓光：纸片亮背景紧邻暗边缘时透出一圈暖金剪影辉光
      float rimBack = smoothstep(0.14, 0.68, edgeMag) * smoothstep(0.30, 0.85, avgNbr);
      col += bloom * vec3(1.12, 0.94, 0.68) * (0.58 * u_intensity);
      col += vec3(1.10, 0.88, 0.56) * (rimBack * 0.22 * u_intensity);

      // 5. 物理级体积光束（自太阳方向斜射而下的柔和神圣金光柱 God-Rays）
      float sunCenterD = length((v_uv - vec2(0.57, 0.22)) * vec2(1.4, 1.0));
      float rayAng = atan(v_uv.y - 0.14, v_uv.x - 0.58);
      float shafts = 0.5 + 0.5 * sin(rayAng * 14.0 + u_time * 0.28 + h0 * 0.6);
      float shafts2 = 0.5 + 0.5 * sin(rayAng * 8.0 - u_time * 0.18);
      float godRay = exp(-sunCenterD * 1.45) * (0.45 + 0.55 * shafts * shafts2) * smoothstep(0.95, 0.15, v_uv.y);
      col += vec3(1.0, 0.88, 0.58) * (godRay * 0.22 * u_intensity);

      // 6. 微粒连史纸纤维触感与手提宫灯微弱暖晕
      float lanternSpotGlow = exp(-lampDist * 3.1) * 0.16 * u_intensity;
      col += vec3(1.0, 0.86, 0.55) * lanternSpotGlow;
      col *= (0.965 + h0 * 0.075 * u_intensity);

      // 柔和高光压缩，亮堂却绝不刺眼过曝
      col = col / (1.0 + col * 0.11);
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `;

  class PaperLightingStage {
    constructor() {
      this.canvas = document.getElementById("paper-gl-canvas");
      this.motesCanvas = document.getElementById("motes-canvas");
      this.stage = document.getElementById("stage");
      this.enabled = true;
      this.gl = null;
      this.ready = false;
      this.lightX = 0.56;
      this.lightY = 0.30;
      this.targetX = 0.56;
      this.targetY = 0.30;
      this.startMs = performance.now();
      this.tainted = false;
      this.motes = [];
      this.initMotes();
      this.init();
    }

    initMotes() {
      for (let i = 0; i < 42; i++) {
        this.motes.push({
          x: Math.random(),
          y: Math.random(),
          r: 0.9 + Math.random() * 2.2,
          vy: -(0.00018 + Math.random() * 0.00042),
          vx: (Math.random() - 0.5) * 0.00022,
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    init() {
      if (!this.canvas || !this.stage) return;

      this.stage.addEventListener("pointermove", (e) => {
        const r = this.stage.getBoundingClientRect();
        this.targetX = Math.max(0.05, Math.min(0.95, (e.clientX - r.left) / r.width));
        this.targetY = Math.max(0.05, Math.min(0.95, (e.clientY - r.top) / r.height));
        const amb = document.getElementById("ambient-light-veil");
        if (amb) {
          amb.style.setProperty("--lx", `${(this.targetX * 100).toFixed(1)}%`);
          amb.style.setProperty("--ly", `${(this.targetY * 100).toFixed(1)}%`);
        }
      });

      const gl = this.canvas.getContext("webgl", { alpha: false, antialias: false, preserveDrawingBuffer: true });
      if (!gl) {
        this.enableCssFallback();
        return;
      }
      this.gl = gl;

      const compile = (type, src) => {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
          console.warn("Shader compile:", gl.getShaderInfoLog(sh));
          return null;
        }
        return sh;
      };
      const vs = compile(gl.VERTEX_SHADER, VS);
      const fs = compile(gl.FRAGMENT_SHADER, FS);
      if (!vs || !fs) { this.enableCssFallback(); return; }

      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        this.enableCssFallback();
        return;
      }
      gl.useProgram(prog);
      this.prog = prog;

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(prog, "a_pos");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      this.tex = tex;

      this.uRes = gl.getUniformLocation(prog, "u_res");
      this.uLight = gl.getUniformLocation(prog, "u_light");
      this.uTime = gl.getUniformLocation(prog, "u_time");
      this.uIntensity = gl.getUniformLocation(prog, "u_intensity");

      this.ready = true;
      this.stage.classList.add("gl-lighting-active");
      requestAnimationFrame(() => this.loop());
    }

    enableCssFallback() {
      this.ready = false;
      this.stage.classList.remove("gl-lighting-active");
      this.stage.classList.add("css-lighting-fallback");
      requestAnimationFrame(() => this.renderMotesOnly());
    }

    getActiveSource() {
      const activeScreen = document.querySelector(".screen.active");
      if (!activeScreen) return null;
      // 优先选择可见的静态纯净大背景图(<img>)或动态视频(<video>)
      const img = activeScreen.querySelector("img.bg-art:not(.hidden-source)");
      if (img && img.complete && img.naturalWidth > 0) return img;
      const v = activeScreen.querySelector("video.bg-video:not(.hidden-source)");
      if (v && v.readyState >= 2 && v.videoWidth > 0) return v;
      return null;
    }

    toggle() {
      this.enabled = !this.enabled;
      if (this.stage) this.stage.classList.toggle("lighting-off", !this.enabled);
      return this.enabled;
    }

    drawMotes(tSec) {
      if (!this.motesCanvas || !this.enabled) {
        if (this.motesCanvas) {
          const ctx = this.motesCanvas.getContext("2d");
          ctx && ctx.clearRect(0, 0, this.motesCanvas.width, this.motesCanvas.height);
        }
        return;
      }
      const w = this.motesCanvas.clientWidth || 1280;
      const h = this.motesCanvas.clientHeight || 720;
      if (this.motesCanvas.width !== w || this.motesCanvas.height !== h) {
        this.motesCanvas.width = w;
        this.motesCanvas.height = h;
      }
      const ctx = this.motesCanvas.getContext("2d");
      ctx.clearRect(0, 0, w, h);
      for (const m of this.motes) {
        m.x = (m.x + m.vx + 1.0) % 1.0;
        m.y = (m.y + m.vy + 1.0) % 1.0;
        const pulse = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(tSec * 1.4 + m.phase));
        const px = m.x * w;
        const py = m.y * h;
        const g = ctx.createRadialGradient(px, py, 0, px, py, m.r * 3.2);
        g.addColorStop(0, `rgba(255, 240, 195, ${(pulse * 0.85).toFixed(2)})`);
        g.addColorStop(0.5, `rgba(248, 206, 118, ${(pulse * 0.35).toFixed(2)})`);
        g.addColorStop(1, "rgba(248, 206, 118, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, m.r * 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    updateParallax(tSec) {
      if (!this.stage) return;
      const nx = (this.lightX - 0.5);
      const ny = (this.lightY - 0.5);
      const driftX = Math.sin(tSec * 0.65) * 4.5;
      const driftY = Math.cos(tSec * 0.52) * 2.5;
      this.stage.style.setProperty("--px-bg", `${(-nx * 9).toFixed(2)}px`);
      this.stage.style.setProperty("--py-bg", `${(-ny * 5).toFixed(2)}px`);
      this.stage.style.setProperty("--px-mid", `${(nx * 16 + driftX).toFixed(2)}px`);
      this.stage.style.setProperty("--py-mid", `${(ny * 10 + driftY).toFixed(2)}px`);
      this.stage.style.setProperty("--px-stage", `${(nx * 24).toFixed(2)}px`);
      this.stage.style.setProperty("--py-stage", `${(ny * 14).toFixed(2)}px`);
      this.stage.style.setProperty("--px-fg", `${(nx * 38 - driftX * 0.6).toFixed(2)}px`);
      this.stage.style.setProperty("--py-fg", `${(ny * 22).toFixed(2)}px`);
    }

    renderMotesOnly() {
      const tSec = (performance.now() - this.startMs) * 0.001;
      this.lightX += (this.targetX - this.lightX) * 0.1;
      this.lightY += (this.targetY - this.lightY) * 0.1;
      this.updateParallax(tSec);
      this.drawMotes(tSec);
      requestAnimationFrame(() => this.renderMotesOnly());
    }

    loop() {
      if (!this.ready || this.tainted) return;
      const gl = this.gl;
      const src = this.getActiveSource();
      const tSec = (performance.now() - this.startMs) * 0.001;

      this.lightX += (this.targetX - this.lightX) * 0.1;
      this.lightY += (this.targetY - this.lightY) * 0.1;
      this.updateParallax(tSec);

      if (src) {
        const sw = src.videoWidth || src.naturalWidth || 1280;
        const sh = src.videoHeight || src.naturalHeight || 720;
        const w = Math.min(1600, this.stage.clientWidth || 1280);
        const h = Math.round(w * 9 / 16);
        if (this.canvas.width !== w || this.canvas.height !== h) {
          this.canvas.width = w;
          this.canvas.height = h;
        }
        gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        try {
          gl.bindTexture(gl.TEXTURE_2D, this.tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
          gl.uniform2f(this.uRes, sw, sh);
          gl.uniform2f(this.uLight, this.lightX, this.lightY);
          gl.uniform1f(this.uTime, tSec);
          gl.uniform1f(this.uIntensity, this.enabled ? 1.0 : 0.0);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        } catch (err) {
          this.tainted = true;
          this.enableCssFallback();
          return;
        }
      }
      this.drawMotes(tSec);
      requestAnimationFrame(() => this.loop());
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    window.paperLighting = new PaperLightingStage();
  });
})();
