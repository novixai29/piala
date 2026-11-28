/* Piala — the loom.
 *
 * An ordered-dither halftone of a Kazak carpet, drawn in Piala's wine ink on the
 * cream ground. The dot lattice is fixed; the carpet moves through it as you
 * scroll, so the grid reads as the loom and the rug reads as the weave passing
 * over it. Auto-levels were measured once from the whole sequence and are pinned
 * in the code (LO/HI), so dot density never pulses as the crop changes.
 *
 * Tuning lives in CFG. Everything else is machinery.
 */
(() => {
  'use strict';

  const CFG = {
    // Only the carpet's bottom border is ever drawn — the closing band samples a
    // slice of it and nothing else reads this image. Shipping the whole 1600x900
    // rug to use 112 rows of it cost 394KB for 30KB of pixels, so the strip is
    // what ships now.
    src: 'assets/selvedge.webp',

    // The hero is the source clip's own 48 frames, not a zoom over the still.
    // The clip is generative: the weave re-forms as the camera pulls back, and
    // no zoom over a single still can reproduce that. What the zoom curve below
    // still does is size the lattice and the wordmark — the camera follows the
    // same 2.35 -> 1.0 move the code used to fake, so one dot stays one knot.
    // Frames are 416px wide
    // because the halftone samples into a ~260-column buffer and never reads
    // more (see COLS_WIDE); shipping 1920px would be 4x the bytes for pixels
    // the dither throws away. The closing band keeps its own source for the same
    // reason: it needs a full-resolution strip of the carpet's border, which a
    // 234px-tall hero frame cannot give it.
    frames: {
      // Frame 0 alone, cut from the sheet (31 KB against 520 KB). The hero
      // paints from it the moment it lands and the sheet takes over when it
      // arrives. At the top of the runway the two are the same pixels, so the
      // swap is invisible; scrolled early, the carpet holds frame 0 rather than
      // sitting blank. On a slow phone line that is ~0.3s instead of ~6s.
      poster: 'assets/weave-poster.jpg',
      src:    'assets/weave.jpg',
      cols:   8,
      rows:   6,
      count:  48,
      w:      416,
      h:      234,
      margin: 2,     // outer border of the sheet
      pad:    2,     // gutter between cells, so a downscale cannot bleed
    },

    // cell geometry — airiness is cell size against dot fill, not dot count
    spacing:   0.06,   // fraction of each cell left as gap
    dotScale:  1.08,   // dot radius as a fraction of what remains — over 1.0 so
                       // the top tone step closes up and the carpet's dark field
                       // reads as a field, not a tint
    levels:    5,      // tone steps
    contrast:  1.38,   // multiplier around mid-grey
    brightness: -0.01,
    floor:     0.045,  // kill residual texture below this

    colorMix:  0.22,   // 0 = flat ink, 1 = the carpet's own colour
    ink:    { r: 0x64, g: 0x25, b: 0x24 },   // خمري داكن #642524, == --ink
    ground: '#ead1a7',                       // شاي بحليب #EAD1A7, == --cream

    // The carpet's own zoom now lives in the frames. These two are kept because
    // the wordmark still has to recede on exactly the curve it always did.
    zoomIn:  2.35,     // scroll start: the medallion and the field around it
    zoomOut: 1.0,      // scroll end: the whole carpet, edge to edge
    focus:  { x: 0.5, y: 0.5 },

    twist:      0.62,  // radians of rotation at the centre of the pointer field
    warpRadius: 0.6,   // fraction of the larger canvas axis

    // The source image is now the slice itself, so the band reads all of it.
    // Kept as a fraction rather than folded away: a future strip that carries
    // more field above the border can be trimmed here without recropping.
    bandStrip: 1,
  };

  const TAU = Math.PI * 2;

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ── 8×8 Bayer, built by recursing a 2×2 into each quadrant ── */
  function bayer(n) {
    if (n === 1) return [[0]];
    const s = bayer(n / 2), h = n / 2;
    const out = Array.from({ length: n }, () => new Array(n));
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < h; x++) {
        const v = s[y][x] * 4;
        out[y][x] = v;
        out[y][x + h] = v + 2;
        out[y + h][x] = v + 3;
        out[y + h][x + h] = v + 1;
      }
    }
    return out;
  }
  const BAY = new Float32Array(64);
  {
    const m = bayer(8);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) BAY[y * 8 + x] = (m[y][x] + 0.5) / 64;
  }

  /* ── shared scratch buffer ── */
  const buf = document.createElement('canvas');
  const bufCtx = buf.getContext('2d', { willReadFrequently: true });

  // Tone range, pinned for the life of the page — recomputing per frame makes
  // the dot density visibly pulse. These are the 2nd and 98th luma percentiles
  // across all 48 frames of weave.jpg (gutters excluded), measured in Chrome
  // with the same 96px montage the page used to build on every load. Fixed
  // rather than measured live so the poster frame paints at the sequence's
  // density before the sheet exists, and so the first paint skips a 48-frame
  // montage plus a histogram. Re-measure if weave.jpg is ever replaced.
  const LO = 31, HI = 163;

  // One cell of the frame sheet. The margin and the inter-cell gutter are what
  // keep a neighbouring frame from bleeding in when the buffer downscale
  // samples close to an edge.
  function frameRect(i) {
    const F = CFG.frames;
    const c = i % F.cols, r = (i / F.cols) | 0;
    return {
      sx: F.margin + c * (F.w + F.pad),
      sy: F.margin + r * (F.h + F.pad),
      sw: F.w,
      sh: F.h,
    };
  }


  /* ── bucketed dot store, reused frame to frame ── */
  const buckets = new Map();
  function collect(key, qr, qg, qb, radius, x, y) {
    let b = buckets.get(key);
    if (!b) {
      b = {
        style: `rgb(${qr | 8},${qg | 8},${qb | 8})`,
        radius,
        xs: new Float32Array(2048),
        ys: new Float32Array(2048),
        n: 0,
      };
      buckets.set(key, b);
    } else if (b.n === 0) {
      b.radius = radius;
    }
    if (b.n === b.xs.length) {
      const xs = new Float32Array(b.n * 2); xs.set(b.xs); b.xs = xs;
      const ys = new Float32Array(b.n * 2); ys.set(b.ys); b.ys = ys;
    }
    b.xs[b.n] = x; b.ys[b.n] = y; b.n++;
  }

  /* ── the engine ── */
  function paint(ctx, W, H, img, src, cell, warp) {
    const cols = Math.max(1, Math.ceil(W / cell) + 1);
    const rows = Math.max(1, Math.ceil(H / cell) + 1);

    if (buf.width !== cols || buf.height !== rows) { buf.width = cols; buf.height = rows; }
    bufCtx.globalAlpha = 1;
    bufCtx.clearRect(0, 0, cols, rows);
    bufCtx.drawImage(img, src.sx, src.sy, src.sw, src.sh, 0, 0, cols, rows);
    // 48 keyframes over a 260vh runway would step visibly under a slow scroll,
    // so the frame the playhead is heading into is cross-faded over the one it
    // is leaving. The blend happens in the cell buffer — a few hundred pixels
    // wide — before quantising, so it costs one drawImage and no extra read.
    if (src.next && src.mix > 0) {
      bufCtx.globalAlpha = src.mix;
      bufCtx.drawImage(img, src.next.sx, src.next.sy, src.next.sw, src.next.sh, 0, 0, cols, rows);
      bufCtx.globalAlpha = 1;
    }
    const data = bufCtx.getImageData(0, 0, cols, rows).data;

    const maxR = (cell * (1 - CFG.spacing) * 0.5) * CFG.dotScale;
    const invRange = 1 / (HI - LO);
    const steps = CFG.levels - 1;
    const { r: IR, g: IG, b: IB } = CFG.ink;
    const MIX = CFG.colorMix;

    buckets.forEach(b => { b.n = 0; });

    let wcx = 0, wcy = 0, wr = 0, wamt = 0, warping = false;
    if (warp && warp.amount > 0.001) {
      warping = true;
      wcx = warp.cx * cols; wcy = warp.cy * rows;
      wr = CFG.warpRadius * Math.max(cols, rows);
      wamt = warp.amount;
    }
    const wr2 = wr * wr;

    for (let y = 0; y < rows; y++) {
      const brow = (y & 7) * 8;
      const cy = (y + 0.5) * cell;
      for (let x = 0; x < cols; x++) {
        let u = x, v = y;

        // displace the SAMPLING coordinates, not the drawn output: a rotational
        // twist, because a medallion is a radial subject
        if (warping) {
          const dx = x - wcx, dy = y - wcy;
          const d2 = dx * dx + dy * dy;
          if (d2 < wr2) {
            const f = 1 - Math.sqrt(d2) / wr;
            const a = wamt * f * f;
            const ca = Math.cos(a), sa = Math.sin(a);
            u = wcx + dx * ca - dy * sa;
            v = wcy + dx * sa + dy * ca;
          }
        }

        let bx = u | 0, by = v | 0;
        if (bx < 0) bx = 0; else if (bx >= cols) bx = cols - 1;
        if (by < 0) by = 0; else if (by >= rows) by = rows - 1;

        const i = (by * cols + bx) << 2;
        if (data[i + 3] === 0) continue;
        const r = data[i], g = data[i + 1], b = data[i + 2];

        let t = (0.2126 * r + 0.7152 * g + 0.0722 * b - LO) * invRange;
        if (t < 0) t = 0; else if (t > 1) t = 1;
        t = (t - 0.5) * CFG.contrast + 0.5 + CFG.brightness;

        // the carpet's dark field is the ink; its cream motifs are the ground
        let val = 1 - t;
        if (val < CFG.floor) continue;
        if (val > 1) val = 1;

        const s = val * steps;
        let lv = s | 0;
        if (s - lv > BAY[brow + (x & 7)]) lv++;
        if (lv <= 0) continue;
        if (lv > steps) lv = steps;

        const cr = (IR + (r - IR) * MIX) | 0;
        const cg = (IG + (g - IG) * MIX) | 0;
        const cb = (IB + (b - IB) * MIX) | 0;

        const qr = cr & 0xf0, qg = cg & 0xf0, qb = cb & 0xf0;
        const key = (((qr << 8) | (qg << 4) | qb) << 3) | lv;

        // radius is re-stamped every time: the same bucket is reused across
        // paints that run at different cell sizes
        collect(key, qr, qg, qb, (lv / steps) * maxR, (x + 0.5) * cell, cy);
      }
    }

    ctx.fillStyle = CFG.ground;
    ctx.fillRect(0, 0, W, H);

    buckets.forEach(b => {
      if (!b.n) return;
      ctx.fillStyle = b.style;
      ctx.beginPath();
      const rad = b.radius;
      for (let i = 0; i < b.n; i++) {
        const px = b.xs[i], py = b.ys[i];
        ctx.moveTo(px + rad, py);
        ctx.arc(px, py, rad, 0, TAU);
      }
      ctx.fill();
    });
  }

  /* ── canvas sizing ── */
  function size(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    return { w, h, dpr };
  }
  function fit(canvas) {
    const { w, h, dpr } = size(canvas);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  /* ── the engine, on the GPU ───────────────────────────────────────────────
     The hero's halftone as one fragment shader: the same recipe as paint()
     above, evaluated per pixel instead of per dot. paint() builds tens of
     thousands of arc subpaths in script every scroll frame and hands them to
     the browser's path rasteriser; on an iPhone that stayed laggy however far
     the dot count was cut (owner's report, 2026-11-10), and Safari may also
     re-decode the 4.7-megapixel frame sheet for each drawImage. Here the sheet
     is uploaded to a texture once and a frame is a single draw call.

     Parity with paint(), line for line: the cell grid and its +1 overscan, the
     twist applied to the SAMPLING cell, luma -> pinned levels -> contrast, the
     floor, Bayer on the unwarped cell index, the 16-step colour buckets, and
     the dot radius. The one deliberate difference is the downscale: paint()
     lets drawImage average a frame into the cell buffer, the shader takes four
     bilinear taps across each cell's footprint.

     paint() stays: it draws the closing band (rare, small) and is the hero's
     fallback where WebGL is missing or `?loom=2d` asks for it. */
  const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const FRAG = `
precision highp float;
uniform sampler2D uTex, uBay;
uniform vec2 uRes;
uniform float uDpr, uCell, uMix, uColorMix;
uniform vec4 uA, uB, uWarp, uTone;
uniform vec3 uDot, uInk, uGround;
vec3 tap(vec4 r, vec2 t) { return texture2D(uTex, r.xy + t * r.zw).rgb; }
vec3 frame(vec4 r, vec2 b, vec2 grid) {
  return (tap(r, (b + vec2(.25, .25)) / grid) + tap(r, (b + vec2(.75, .25)) / grid) +
          tap(r, (b + vec2(.25, .75)) / grid) + tap(r, (b + vec2(.75, .75)) / grid)) * .25;
}
void main() {
  vec2 px = vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr;
  vec2 cell = floor(px / uCell);
  vec2 grid = ceil(uRes / uCell) + 1.;
  vec2 uv = cell;
  if (uWarp.w > .001) {
    vec2 d = cell - uWarp.xy;
    float d2 = dot(d, d);
    if (d2 < uWarp.z * uWarp.z) {
      float f = 1. - sqrt(d2) / uWarp.z;
      float a = uWarp.w * f * f;
      float ca = cos(a), sa = sin(a);
      uv = uWarp.xy + vec2(d.x * ca - d.y * sa, d.x * sa + d.y * ca);
    }
  }
  vec2 b = clamp(floor(uv), vec2(0.), grid - 1.);
  vec3 c = frame(uA, b, grid);
  if (uMix > 0.) c = mix(c, frame(uB, b, grid), uMix);
  c *= 255.;
  float t = clamp((dot(c, vec3(.2126, .7152, .0722)) - uTone.x) * uTone.y, 0., 1.);
  t = (t - .5) * uTone.z + .5 + uTone.w;
  float val = 1. - t;
  vec3 col = uGround;
  if (val >= uDot.x) {
    float s = min(val, 1.) * uDot.y;
    float lv = floor(s);
    float bay = (texture2D(uBay, (mod(cell, 8.) + .5) / 8.).r * 63.75 + .5) / 64.;
    if (s - lv > bay) lv += 1.;
    lv = min(lv, uDot.y);
    if (lv > 0.) {
      vec3 q = (floor((uInk + (c - uInk) * uColorMix) / 16.) * 16. + 8.) / 255.;
      float r = lv / uDot.y * uDot.z;
      float a = clamp((r - distance(px, (cell + .5) * uCell)) * uDpr + .5, 0., 1.);
      col = mix(uGround, q, a);
    }
  }
  gl_FragColor = vec4(col, 1.);
}`;

  function makeGL(cv) {
    if (/[?&]loom=2d\b/.test(location.search)) return null;
    let gl = null;
    try {
      gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false,
        preserveDrawingBuffer: true, powerPreference: 'low-power' });
    } catch (e) {}
    if (!gl) return null;
    const hi = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    if (!hi || !hi.precision || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096) return null;

    const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const ground = hex(CFG.ground).map(v => v / 255);
    let U = null, tex = null, texSource = null, lost = false;

    function build() {
      const sh = (type, src) => {
        const o = gl.createShader(type);
        gl.shaderSource(o, src); gl.compileShader(o);
        return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null;
      };
      const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
      if (!vs || !fs) return false;
      const prog = gl.createProgram();
      gl.attachShader(prog, vs); gl.attachShader(prog, fs);
      gl.bindAttribLocation(prog, 0, 'p');
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      U = {};
      ['uTex', 'uBay', 'uRes', 'uDpr', 'uCell', 'uMix', 'uColorMix', 'uA', 'uB', 'uWarp', 'uTone', 'uDot', 'uInk', 'uGround']
        .forEach(n => { U[n] = gl.getUniformLocation(prog, n); });

      // Bayer as an 8x8 texture: the raw 0..63 rank times four, so it survives
      // eight bits exactly and the shader rebuilds (rank + 0.5) / 64.
      const bay = new Uint8Array(64);
      for (let i = 0; i < 64; i++) bay[i] = Math.round(BAY[i] * 64 - 0.5) * 4;
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 8, 8, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, bay);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

      gl.activeTexture(gl.TEXTURE0);
      tex = gl.createTexture(); texSource = null;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      // the pixels as the file holds them, the same bytes drawImage read
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);

      gl.uniform1i(U.uTex, 0); gl.uniform1i(U.uBay, 1);
      gl.uniform1f(U.uColorMix, CFG.colorMix);
      gl.uniform3f(U.uInk, CFG.ink.r, CFG.ink.g, CFG.ink.b);
      gl.uniform3f(U.uGround, ground[0], ground[1], ground[2]);
      gl.uniform4f(U.uTone, LO, 1 / (HI - LO), CFG.contrast, CFG.brightness);
      return true;
    }
    if (!build()) return null;

    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });
    cv.addEventListener('webglcontextrestored', () => { lost = !build(); shown = -1; requestPaint(); });

    return {
      // `src` is frameSrc()/frameCrop()'s rect, in the source image's pixels.
      draw(source, src, cell, warp, w, h, dpr) {
        if (lost) return;
        if (texSource !== source) {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
          texSource = source;
        }
        const iw = source.naturalWidth, ih = source.naturalHeight;
        const cols = Math.max(1, Math.ceil(w / cell) + 1), rows = Math.max(1, Math.ceil(h / cell) + 1);
        gl.viewport(0, 0, w * dpr, h * dpr);
        gl.uniform2f(U.uRes, w, h);
        gl.uniform1f(U.uDpr, dpr);
        gl.uniform1f(U.uCell, cell);
        gl.uniform4f(U.uA, src.sx / iw, src.sy / ih, src.sw / iw, src.sh / ih);
        const n = src.next && src.mix > 0 ? src.next : null;
        if (n) gl.uniform4f(U.uB, n.sx / iw, n.sy / ih, n.sw / iw, n.sh / ih);
        gl.uniform1f(U.uMix, n ? src.mix : 0);
        const on = warp && warp.amount > 0.001;
        gl.uniform4f(U.uWarp, on ? warp.cx * cols : 0, on ? warp.cy * rows : 0,
          CFG.warpRadius * Math.max(cols, rows), on ? warp.amount : 0);
        gl.uniform3f(U.uDot, CFG.floor, CFG.levels - 1, cell * (1 - CFG.spacing) * 0.5 * CFG.dotScale);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
    };
  }

  // The lattice is sized in columns, not pixels: a fixed pixel cell that reads
  // as a weave at 1280 collapses into a blocky mosaic at 375.
  const COLS_WIDE = 260;   // columns across when the whole carpet is on screen
  const MIN_CELL = 2.6;    // below this a dot stops reading as a dot
  const MAX_CELL = 5.0;
  const MAX_CELLS = 72000; // paint-cost ceiling per frame

  function baseCell(w) {
    return Math.max(MIN_CELL, Math.min(MAX_CELL, w / COLS_WIDE));
  }

  // A narrow screen cannot hold enough columns to survive a long pull-back, so
  // it starts closer in rather than starting illegible.
  function zoomStart(w) {
    return w < 700 ? 1.5 : CFG.zoomIn;
  }

  // One dot, one knot. The knots are in the frames now rather than in a crop,
  // but the count on screen still rises as the camera pulls back, so the
  // lattice still has to tighten with it — a grid that stays put dissolves the
  // weave into noise exactly when the whole carpet should resolve, and paints
  // the close-up at the wide shot's dot count for no gain.
  function cellAtZoom(w, h, zoom) {
    let cell = baseCell(w) * zoom;
    // Never more columns than the frame has pixels to fill them. A portrait
    // phone cover-fits a 16:9 frame, so it sees a slice only ~108 source pixels
    // wide; the 2.6px floor above asked for 150 columns of it, and the dot count
    // climbed from 12k to 35k down the runway for no added detail — on an
    // iPhone that was the pull-back getting heavier with every frame. Wide
    // screens see ~374 source pixels and never reach this floor.
    const F = CFG.frames;
    const srcCols = Math.min(F.w, F.h * (w / h));
    cell = Math.max(cell, w / srcCols) * cellScale;
    while ((w / cell + 1) * (h / cell + 1) > MAX_CELLS) cell *= 1.1;
    return cell;
  }

  /* Slow-device budget. Paint cost is linear in dots, and the dot count goes
     with 1/cell², so a device that cannot paint a hero frame inside the budget
     gets slightly larger dots: one step, taken once, from the median of its
     first few scroll paints (the first paint carries image decode and canvas
     setup, so it is not evidence). Measured on a 6x-throttled phone, 22–29ms a
     frame became ~11ms. Capped at 1.4, past which the lattice stops reading as
     knots. Never re-tuned afterwards: a density that drifts mid-scroll reads
     as a glitch, a fixed coarser weave does not. */
  const PAINT_BUDGET = 11;   // ms of script per hero frame, leaving room to raster
  const CELL_SCALE_MAX = 1.4;
  let cellScale = 1;
  const samples = [];
  let calibrated = false, paints = 0;
  function calibrate(ms) {
    if (calibrated || ++paints === 1) return;
    samples.push(ms);
    if (samples.length < 4) return;
    calibrated = true;
    samples.sort((a, b) => a - b);
    const median = (samples[1] + samples[2]) / 2;
    if (median > PAINT_BUDGET) {
      cellScale = Math.min(CELL_SCALE_MAX, Math.sqrt(median / PAINT_BUDGET));
      shown = -1;          // repaint at the new lattice on the next frame
      requestPaint();
    }
  }

  // The camera's own zoom, which the frames follow. Still the wordmark's driver.
  function zoomAt(w, p) {
    const z0 = zoomStart(w);
    return { z0, zoom: z0 + (CFG.zoomOut - z0) * smoothstep(p) };
  }

  // Cover-fit the canvas inside one frame of the sheet. No zoom term survives
  // here — the camera move is in the frames. All that is left is the aspect
  // correction that stops a portrait phone stretching a 16:9 frame.
  function frameCrop(i, W, H) {
    const F = CFG.frames;
    const r = frameRect(i);
    const cAR = W / H, fAR = F.w / F.h;
    let sw, sh;
    if (cAR > fAR) { sw = F.w; sh = F.w / cAR; }
    else { sh = F.h; sw = F.h * cAR; }
    return {
      sx: r.sx + (F.w - sw) * CFG.focus.x,
      sy: r.sy + (F.h - sh) * CFG.focus.y,
      sw,
      sh,
    };
  }

  const smoothstep = p => p * p * (3 - 2 * p);
  const clamp01 = p => (p < 0 ? 0 : p > 1 ? 1 : p);

  /* ── wiring ── */
  // Three sources: the poster opens the hero, the sheet takes it over, and the
  // still drives the closing band. The still's src is set later, by the
  // below-the-fold release at the end of this file, so it never competes with
  // the hero for a slow line.
  const img = new Image();
  img.decoding = 'async';

  const poster = new Image();
  poster.decoding = 'async';
  poster.src = CFG.frames.poster;

  // The sheet's src is set once the poster has landed (see whenDecoded(poster)
  // below), not here. Requested together, the 520 KB sheet took most of a 3G
  // line and the 31 KB poster needed 2.6s instead of ~0.6s; in order, the
  // poster paints first and the sheet follows one round trip later — which no
  // one sees, because the poster is already on screen.
  const sheet = new Image();
  sheet.decoding = 'async';

  // Ready means loaded AND decoded. Not naturalWidth: a JPEG reports its size
  // as soon as its header arrives, seconds before the rest on a slow line, and
  // reading that as "the sheet is here" skipped the poster and drew from a
  // half-downloaded image. Not `complete` either: an arrived but undecoded
  // image draws as transparent on a busy main thread.
  let posterReady = false, sheetReady = false;

  const hero = document.getElementById('hero');
  const stage = hero.querySelector('.hero__stage');
  // The hero draws on the GPU where it can (see makeGL). A canvas that has
  // handed out a WebGL context can never give a 2D one, so if the GL setup
  // fails after that point the element is swapped for a clean copy and the
  // hero falls back to paint().
  let canvas = document.getElementById('weave');
  const glHero = makeGL(canvas);
  if (!glHero && !canvas.getContext('2d')) {
    const fresh = canvas.cloneNode(false);
    canvas.replaceWith(fresh);
    canvas = fresh;
  }
  const mark = document.getElementById('heroMark');
  const cue = document.getElementById('heroCue');
  const bands = document.querySelectorAll('.close__band');
  const pour = document.getElementById('pour');

  const pointer = { x: 0.5, y: 0.5, want: 0 };
  const eased = { x: 0.5, y: 0.5, amt: 0 };

  let progress = 0, shown = -1, shownAmt = -1, shownX = -1, shownY = -1;
  let needsResize = true;

  // Measured against the sticky stage (100svh), not window.innerHeight: on iOS
  // the address bar collapses as the reader scrolls down, innerHeight grows by
  // ~100px mid-gesture, and a runway measured against it made the playhead
  // jump. The stage's height does not change with the bar.
  function heroProgress() {
    const total = hero.offsetHeight - stage.offsetHeight;
    if (total <= 0) return 0;
    return clamp01(-hero.getBoundingClientRect().top / total);
  }

  // The playhead is continuous; the sequence is not. Take the frame below the
  // playhead and cross-fade toward the next by the fraction between them.
  function frameSrc(w, h) {
    const F = CFG.frames;
    // Poster only: frame 0 is the whole image, so the crop shifts back by the
    // sheet's outer margin and there is nothing to cross-fade toward.
    if (!sheetReady) {
      const src = frameCrop(0, w, h);
      src.sx -= F.margin; src.sy -= F.margin;
      return src;
    }
    const t = smoothstep(progress) * (F.count - 1);
    const i = Math.min(F.count - 1, Math.max(0, Math.floor(t)));
    const src = frameCrop(i, w, h);
    if (i < F.count - 1) { src.next = frameCrop(i + 1, w, h); src.mix = t - i; }
    return src;
  }

  /* ── the pour ──────────────────────────────────────────────────────────────
     Tied to the scrollbar. The stream fills as the reader travels down and runs
     back into the dallah as they travel up, so the drawing is scrubbed rather
     than played, and the gesture is reversible.

     This replaces a timed playback (clock 2026-08-30 → scrubbed 2026-09-03, at
     the owner's request). The clock existed for a real reason: on a scrubbed
     animation the duration is however long the reader takes to cross the runway,
     so a fast scroller crosses the whole pour in a handful of frames. That cost
     is accepted here — running the stream backwards is the point, and no timer
     can do it.

     It owns its own rAF-coalesced scroll listener rather than riding the hero's
     paint loop, because that loop is wired inside start(), which waits on a
     520 KB frame sheet — sharing it left the figure frozen on frame 0 until the
     image landed, and permanently if it failed. It writes a style only when the
     frame actually changes: the sheet is a CSS mask, so a repeated write is a
     wasted style recalc rather than a wasted pixel.

     There IS a timer here — the clock below, and it is the only one on the page.
     pourLoopSync fences it on the figure being wholly on screen, the tab being
     visible, and reduced motion being off; drop any one and it stops. Do not
     read that fence as the leftover of something removed. POUR_LOOP_FROM is
     live and drives the loop.

     The scrub's runway is the figure's climb up the viewport: frame 0 as its top
     touches the foot of the screen, the last frame once it has risen to a
     quarter height. The menu grid and the closing band both sit below it, so
     that climb is always scrollable at every screen height. In practice the
     clock takes over before the scrub reaches that end, which is deliberate —
     see the handover note further down. */
  const POUR_COLS = 8, POUR_ROWS = 6, POUR_N = 48;
  const POUR_END = 0.25;        // figure top at a quarter viewport height = full stream
  const POUR_LOOP_FROM = 27;    // the frame the stream is established by
  const POUR_MS = 62;           // ~16fps while it is still filling: cel cadence
  const POUR_LOOP_MS = 110;     // ~9fps once it is only streaming, so it idles
  let pourShown = -1, pourLoop = 0, pourWhole = false, pourStreaming = false;

  function showPourFrame(i) {
    if (i === pourShown) return;
    pourShown = i;
    pour.style.setProperty('--pour-x', ((i % POUR_COLS) / (POUR_COLS - 1) * 100).toFixed(3) + '%');
    pour.style.setProperty('--pour-y', (((i / POUR_COLS) | 0) / (POUR_ROWS - 1) * 100).toFixed(3) + '%');
  }

  /* Two behaviours, and the scrollbar decides which one is running.

     WHILE THE FIGURE IS PART-WAY ON SCREEN — the reader is still bringing it up,
     and the frame is a pure function of where it sits. Scrolling back up runs
     the stream backwards into the dallah. No timer: the frame is wherever the
     scrollbar says it is.

     ONCE THE WHOLE FIGURE IS ON SCREEN — it has arrived, so it takes over on a
     clock: it finishes filling at ~16fps and then loops frames 27..47 at ~9fps.
     That tail all carries an established stream, so the loop has no seam, where
     looping the whole run would cut a full stream back to an empty cup every
     cycle. The handover is deliberately on *wholly visible* rather than on the
     scrub reaching its end: those are not the same moment, and in the gap
     between them the figure sat fully in view, half-poured and completely still,
     which read as broken rather than as scrubbing.

     Whole-on-screen is measured from the rect the scrub already reads, not from
     an IntersectionObserver — it is a strictly tighter test than any threshold
     an observer could give us, so it needs no second mechanism, and it re-checks
     itself on resize for free. When the figure is taller than the screen, it
     hands over only after it covers the viewport, rather than on first overlap. */
  function pourStopLoop() { clearTimeout(pourLoop); pourLoop = 0; }

  function pourLoopTick() {
    let i = pourShown + 1;
    if (i >= POUR_N || i < 0) { i = POUR_LOOP_FROM; pourStreaming = true; }
    showPourFrame(i);
    pourLoop = setTimeout(pourLoopTick, pourStreaming ? POUR_LOOP_MS : POUR_MS);
  }

  // Nothing ticks unless the whole figure is on a visible tab. This is the only
  // timer on the page, and this is the fence around it.
  function pourLoopSync() {
    const run = pourWhole && !document.hidden && !reduced.matches;
    if (run && !pourLoop) pourLoop = setTimeout(pourLoopTick, pourStreaming ? POUR_LOOP_MS : POUR_MS);
    else if (!run && pourLoop) pourStopLoop();
  }

  function pourScrub() {
    if (!pour) return;
    const vh = window.innerHeight || document.documentElement.clientHeight;
    const r = pour.getBoundingClientRect();
    // Overlap first. The `height >= vh` arm below is for a figure taller than the
    // screen, which can never sit wholly inside it — but that arm says nothing
    // about position, so without this the clock would still call itself "whole"
    // and tick forever with the figure far above the viewport.
    const onScreen = r.bottom > 0 && r.top < vh;
    // An oversized figure cannot fit inside the viewport. Treat it as arrived
    // only once it covers the viewport; `r.height >= vh` alone would start the
    // clock when only a one-pixel sliver is visible at either edge.
    const whole = onScreen && (
      (r.top >= -1 && r.bottom <= vh + 1) ||
      (r.top <= 1 && r.bottom >= vh - 1)
    );
    const was = pourWhole;
    pourWhole = whole;

    if (!whole) {
      // The scrub owns the frame again. Reset the cadence so a second arrival
      // fills at pouring speed rather than resuming at the idle stream rate.
      if (was) { pourStopLoop(); pourStreaming = false; }
      const span = vh * (1 - POUR_END);
      const t = span > 0 ? clamp01((vh - r.top) / span) : 1;
      showPourFrame(Math.round(t * (POUR_N - 1)));
    } else if (!was) {
      pourLoopSync();   // just arrived: hand the frame to the clock
    }
    // whole && was: the clock owns the frame, so do not write one here.
  }

  function startPour() {
    if (!pour) return;
    // Reduced motion gets the finished drawing, stream and all — still, not gone.
    if (reduced.matches) { showPourFrame(POUR_N - 1); return; }
    pourScrub();

    // Its own listener, deliberately. The hero's scroll wiring lives inside
    // start(), which waits on a 520 KB frame sheet — riding it meant the figure
    // sat frozen on frame 0 until that image landed, and forever if it failed.
    // rAF-coalesced so a burst of scroll events collapses to one rect read.
    let pourQueued = false;
    const onPourScroll = () => {
      if (pourQueued) return;
      pourQueued = true;
      requestAnimationFrame(() => { pourQueued = false; pourScrub(); });
    };
    addEventListener('scroll', onPourScroll, { passive: true });
    addEventListener('resize', onPourScroll, { passive: true });
    addEventListener('orientationchange', onPourScroll, { passive: true });
    document.addEventListener('visibilitychange', pourLoopSync);
  }

  function drawHero() {
    const { w, h, dpr } = size(canvas);
    const { z0, zoom } = zoomAt(w, progress);

    // The crop is gone — the pull-back is in the frames themselves. The zoom
    // curve stays, because the lattice and the wordmark both still ride it.
    const source = sheetReady ? sheet : posterReady ? poster : null;
    if (source) {
      const warp = { cx: eased.x, cy: eased.y, amount: eased.amt };
      if (glHero) {
        glHero.draw(source, frameSrc(w, h), cellAtZoom(w, h, zoom), warp, w, h, dpr);
      } else {
        const t0 = performance.now();
        paint(fit(canvas).ctx, w, h, source, frameSrc(w, h), cellAtZoom(w, h, zoom), warp);
        calibrate(performance.now() - t0);   // the 2D path's slow-device budget
      }
    }

    // the wordmark recedes with the carpet, as if woven into it
    mark.style.setProperty('--mark-scale', (zoom / z0).toFixed(4));
    mark.style.setProperty('--mark-opacity', (1 - smoothstep(clamp01((progress - 0.7) / 0.3))).toFixed(3));
    const cueOpacity = 1 - smoothstep(clamp01(progress / 0.12));
    cue.style.setProperty('--cue-opacity', cueOpacity.toFixed(3));
    // Once the cue is invisible its dashed thread is switched off rather than
    // left running behind a zero opacity, and the compositor hint goes with it.
    cue.classList.toggle('is-spent', cueOpacity < 0.01);
  }

  // The carpet's own border strip, closing the page. `data-selvedge` picks which
  // edge is shown and which way up — a carpet's far border is not the near one
  // repeated, so the foot of the page has to be told which end it is:
  //   top     the raw top border (what the strip literally is)
  //   bottom  the carpet's actual bottom border
  //   mirror  the top border reflected
  //   rotate  the top border turned 180°, the way the far end of a real rug reads
  function paintBand(el) {
    if (!img.naturalWidth) return;
    const { ctx, w, h } = fit(el);
    if (w < 2 || h < 2) return;          // not laid out yet (a hidden variant)
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const mode = el.dataset.selvedge || 'top';

    // Cover-fit, never stretch. The border strip is far wider than it is tall,
    // so handing the full width to a short band squashes the knots horizontally
    // and the motifs bunch together. Sample a rect that already has the band's
    // aspect and let it show a section of the border at true proportions.
    let sh = ih * CFG.bandStrip;
    let sw = sh * (w / h);
    if (sw > iw) { sw = iw; sh = sw * (h / w); }
    const src = {
      sx: (iw - sw) / 2,
      sy: mode === 'bottom' ? ih - sh : 0,
      sw,
      sh,
    };

    ctx.save();
    if (mode === 'mirror') { ctx.translate(0, h); ctx.scale(1, -1); }
    else if (mode === 'rotate') { ctx.translate(w, h); ctx.scale(-1, -1); }
    paint(ctx, w, h, img, src, baseCell(w), null);
    ctx.restore();
  }

  function drawBand() { bands.forEach(paintBand); }

  // Paint on demand only. A permanent rAF loop would never let the page go
  // idle — on a tablet parked on the bar all day that is the whole battery.
  let queued = false;
  function requestPaint() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(frame);
  }

  function frame() {
    queued = false;
    if (needsResize) { needsResize = false; shown = -1; drawBand(); }

    eased.amt += (pointer.want - eased.amt) * 0.09;
    eased.x += (pointer.x - eased.x) * 0.12;
    eased.y += (pointer.y - eased.y) * 0.12;

    const p = heroProgress();
    const moved =
      Math.abs(p - shown) > 0.0006 ||
      Math.abs(eased.amt - shownAmt) > 0.002 ||
      Math.abs(eased.x - shownX) > 0.002 ||
      Math.abs(eased.y - shownY) > 0.002;

    if (moved) {
      progress = p;
      drawHero();
      shown = p; shownAmt = eased.amt; shownX = eased.x; shownY = eased.y;
    }

    // keep going only while something is still easing toward its target
    const settling =
      Math.abs(pointer.want - eased.amt) > 0.002 ||
      Math.abs(pointer.x - eased.x) > 0.002 ||
      Math.abs(pointer.y - eased.y) > 0.002;
    if (settling) requestPaint();
  }

  // Reduced motion: no runway, so hold one frame from the middle of the pull-back
  function still() {
    const { w, h, dpr } = size(canvas);
    if (sheetReady) {
      const { zoom } = zoomAt(w, 0.5);
      const src = frameCrop((CFG.frames.count / 2) | 0, w, h), cell = cellAtZoom(w, h, zoom);
      if (glHero) glHero.draw(sheet, src, cell, null, w, h, dpr);
      else paint(fit(canvas).ctx, w, h, sheet, src, cell, null);
    }
    drawBand();
  }

  let started = false;
  function start() {
    if (started) return;
    started = true;

    // A band repaints when its own box changes, which covers first layout, a
    // window resize, and a variant being switched into view from display:none.
    if ('ResizeObserver' in window) {
      const ro = new ResizeObserver(entries => entries.forEach(e => paintBand(e.target)));
      bands.forEach(b => ro.observe(b));
    } else {
      drawBand();
    }

    if (reduced.matches) {
      still();
      window.addEventListener('resize', still, { passive: true });
      return;
    }

    // Width changes only. iOS fires `resize` every time the address bar slides
    // away or back — several times in one scroll down the hero — and treating
    // each as a real resize forced a full repaint of the hero and the closing
    // band mid-scroll. The stage is 100svh and the bands have their own
    // ResizeObserver, so a height-only change needs nothing but the next frame.
    let lastW = window.innerWidth;
    window.addEventListener('resize', () => {
      if (window.innerWidth !== lastW) { lastW = window.innerWidth; needsResize = true; }
      requestPaint();
    }, { passive: true });
    window.addEventListener('orientationchange', () => { needsResize = true; requestPaint(); }, { passive: true });
    window.addEventListener('scroll', requestPaint, { passive: true });

    window.addEventListener('pointermove', e => {
      const r = canvas.getBoundingClientRect();
      if (e.clientY < r.top || e.clientY > r.bottom) {
        if (pointer.want !== 0) { pointer.want = 0; requestPaint(); }
        return;
      }
      pointer.x = clamp01((e.clientX - r.left) / r.width);
      pointer.y = clamp01((e.clientY - r.top) / r.height);
      pointer.want = CFG.twist;
      requestPaint();
    }, { passive: true });

    document.addEventListener('pointerleave', () => { pointer.want = 0; requestPaint(); }, { passive: true });

    requestPaint();
  }

  // The hero starts on whichever lands first, the poster or the sheet. When
  // the sheet follows, the next paint switches to it — a forced repaint, since
  // nothing else may move. Errors count as settled: a missing sheet must still
  // leave the closing band painting rather than stall on a load that never comes.
  const whenDecoded = (im, cb) => {
    const go = () => (im.decode ? im.decode() : Promise.resolve()).then(cb, cb);
    if (im.complete && im.naturalWidth) go();
    else {
      im.addEventListener('load', go, { once: true });
      im.addEventListener('error', () => cb(), { once: true });
    }
  };
  const repaint = () => {
    if (!started) return start();
    if (reduced.matches) still();
    else { shown = -1; requestPaint(); }
  };
  whenDecoded(sheet, () => { sheetReady = sheet.naturalWidth > 0; repaint(); });
  whenDecoded(poster, () => {
    posterReady = poster.naturalWidth > 0;
    if (!sheetReady && posterReady) repaint();
    sheet.src = CFG.frames.src;        // now the line is free for the sheet
  });

  // The still arrives on its own schedule; the band is the only thing waiting.
  // Always listened for: its src is set later, and an Image with no src reports
  // itself complete.
  img.addEventListener('load', drawBand, { once: true });

  // Started here rather than inside start(), which waits on the carpet images:
  // the pour needs none of them, and a page whose hero failed to load should
  // still pour.
  startPour();

  /* Everything below the hero waits for it. On a slow phone line the 520 KB
     frame sheet used to share the connection with ~400 KB the guest cannot see
     yet — the pour (227 KB), the course drawings, the closing band's still — and
     took 6s to land. `art-wait` (set in index.html before the stylesheet
     matches) holds every CSS mask below the fold, and the still's src is not
     set until now. Released on whichever comes first: the menu within a screen
     of the viewport, or the hero sheet settled and the main thread idle.
     A screen, not more: the hero runway is 2.6 screens, so a wider margin
     would fire on load on a phone. A masked element whose image is still on its
     way paints nothing, so release can never flash a solid ink block. */
  {
    const root = document.documentElement;
    const menu = document.getElementById('menu');
    let released = false, nearIO = null;
    const release = () => {
      if (released) return;
      released = true;
      if (nearIO) nearIO.disconnect();
      root.classList.remove('art-wait');
      img.src = CFG.src;
    };
    if (menu && 'IntersectionObserver' in window) {
      nearIO = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) release(); },
        { rootMargin: '100% 0px' });
      nearIO.observe(menu);
    } else release();
    const idle = window.requestIdleCallback || (cb => setTimeout(cb, 200));
    const afterHero = () => idle(release, { timeout: 2000 });
    whenDecoded(sheet, afterHero);
  }

  /* ── the menu weaves in and out: courses follow the scroll, rows stagger ── */
  {
    const courses = document.querySelectorAll('.course');
    courses.forEach(c => {
      c.querySelectorAll('.item').forEach((li, i) => li.style.setProperty('--i', i));
    });

    // The observer runs under reduced motion too. There the reveal is a plain
    // fade with no travel (see the reduced-motion block in styles.css), and a
    // fade is not the part that unsettles anyone. Only a missing
    // IntersectionObserver reveals everything at once, because then there is
    // nothing left to trigger on.
    if (!('IntersectionObserver' in window)) {
      courses.forEach(c => c.classList.add('is-woven'));
    } else {
      // Only here does the menu agree to hide itself: the observer exists and is
      // about to be wired, so something is guaranteed to bring the courses back.
      document.documentElement.classList.add('js-reveal');
      // Reversible: a course weaves in on the way down and unweaves on the way
      // back up, so the reveal follows the scrollbar in both directions instead
      // of firing once. Under reduced motion it stays one-shot — repeating a
      // fade every time a course crosses the viewport edge is exactly the churn
      // that setting exists to prevent.
      const once = reduced.matches;
      // Unweave only through the BOTTOM edge — the reader scrolling back up past
      // it. A course or row leaving through the top stays woven. That is the
      // reveal's meaning anyway, and it is also what keeps it from looping: the
      // unwoven state sits 10–18px lower, so at the top edge hiding a row drew
      // more of it on screen, which revealed it, which lifted it back out, which
      // hid it — a row parked at the top of the screen shook 4–5 times a second.
      // At the bottom edge the same offset pushes a hidden row further out and a
      // shown one further in, so both states hold still there.
      const weave = (entries, obs) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-woven');
            if (once) obs.unobserve(entry.target);
          } else if (!once) {
            const top = entry.rootBounds ? entry.rootBounds.top : 0;
            if (entry.boundingClientRect.top > top) entry.target.classList.remove('is-woven');
          }
        });
      };

      // Two observers, because a course and a row cross the edge of the screen at
      // very different sizes. The course carries its title and its rule; each row
      // then fades on its own account, so a long course arrives as a cascade the
      // reader's own scrolling times, rather than all five rows lighting at once
      // the moment the heading clears the threshold.
      const courseIO = new IntersectionObserver(weave,
        { rootMargin: '0px 0px -12% 0px', threshold: 0.15 });
      courses.forEach(c => courseIO.observe(c));

      // A row is one line tall, so it needs a share-of-itself threshold rather
      // than the course's, and a smaller margin — at -12% a row can sit read and
      // still be waiting to fade in.
      const itemIO = new IntersectionObserver(weave,
        { rootMargin: '0px 0px -5% 0px', threshold: 0.5 });
      document.querySelectorAll('.item').forEach(li => itemIO.observe(li));
    }
  }
})();
