/*
  Techweise Black Month: de lichtgloed en de blacklight-knoppen uit het ontwerp.

  Twee effecten, allebei uit het Figma-bestand (pagina "Optimalisaties", sectie
  "Black Friday"):

  1. "Atmospheric drifting glow": een WebGPU-shader die paars/blauw licht in
     10,1 seconden van links naar rechts en terug laat drijven over een donkere
     ondergrond. Staat op de aftelbalk, de donkere navigatiebalk en het
     aftelkader op de productpagina. De WGSL-code hieronder is letterlijk de
     code uit het ontwerp; alleen de aansturing (canvas, uniforms, tijd) is
     van ons. Zonder WebGPU (oudere Safari, Firefox op Mac/Linux) krijgt het
     element de class tw-bm-glow--css en tekent de stylesheet dezelfde gloed
     als bewegende radial-gradients.

  2. "Blacklight hover": in het ontwerp een shader die de knop onder de muis
     paars/blauw oplicht. Die shader leest de pixels van de knop zelf
     (HTML-in-Canvas), wat browsers nog niet kunnen. De knop is een egaal
     vlak met witte tekst, dus dezelfde uitkomst staat als radial-gradient in
     de stylesheet; dit script zet alleen de muispositie als CSS-variabelen.
     In rust staat de gloed linksboven, precies zoals het ontwerp rendert.

  Gebruik in Liquid:
    <span class="tw-bm-glow" aria-hidden="true"></span>   (in een element met position: relative)
    <a class="button tw-bm-glowbtn">…</a>
*/
(function () {
  'use strict';
  if (window.TwBlackMonth) return;

  // WGSL uit het ontwerp ("Atmospheric drifting glow"), ongewijzigd.
  var WGSL = [
    'diagnostic(off,derivative_uniformity);',
    'struct Uniforms {',
    '  frameData: vec4f,',
    '  inputDimsData: vec4f,',
    '  purpleColor: vec4f,',
    '  blueColor: vec4f,',
    '  violetColor: vec4f,',
    '  indigoColor: vec4f,',
    '  backgroundColor: vec4f,',
    '  glowIntensity: vec4f,',
    '  intensityVariation: vec4f,',
    '  travelStart: vec4f,',
    '  travelEnd: vec4f,',
    '  verticalPosition: vec4f,',
    '  cycleDuration: vec4f,',
    '};',
    '@group(0) @binding(0) var<uniform> u: Uniforms;',
    'struct VsIn {',
    '  @location(0) pos: vec2f,',
    '  @location(1) uv: vec2f,',
    '};',
    'struct VsOut {',
    '  @builtin(position) position: vec4f,',
    '  @location(0) uv: vec2f,',
    '};',
    '@vertex fn vs_main(in: VsIn) -> VsOut {',
    '  var out: VsOut;',
    '  out.position = vec4f(in.pos, 0.0, 1.0);',
    '  out.uv = in.uv;',
    '  return out;',
    '}',
    '@fragment fn fs_main(@location(0) outputUv_in: vec2f) -> @location(0) vec4f {',
    '  let time = u.frameData.x;',
    '  let outputUv = outputUv_in;',
    '  let dims = max(u.frameData.yz, vec2f(1.0));',
    '  let inputDims = max(u.inputDimsData.xy, vec2f(1.0));',
    '  let inputTexel = vec2f(1.0) / inputDims;',
    '  let uv = outputUv;',
    '  let texel = inputTexel;',
    '  let aspect = inputDims.x / max(inputDims.y, 1.0);',
    '  let purpleColor = u.purpleColor;',
    '  let blueColor = u.blueColor;',
    '  let violetColor = u.violetColor;',
    '  let indigoColor = u.indigoColor;',
    '  let backgroundColor = u.backgroundColor;',
    '  let glowIntensity = u.glowIntensity.x;',
    '  let intensityVariation = u.intensityVariation.x;',
    '  let travelStart = u.travelStart.x;',
    '  let travelEnd = u.travelEnd.x;',
    '  let verticalPosition = u.verticalPosition.x;',
    '  let cycleDuration = u.cycleDuration.x;',
    '  let phase = 6.28318530718 * time / max(cycleDuration, 0.1);',
    '  let progress = 0.5 - 0.5 * cos(phase);',
    '  let centerUv = vec2f(mix(travelStart, travelEnd, progress), verticalPosition) / 100.0;',
    '  let shortAxis = min(dims.x, dims.y);',
    '  let radii = vec2f(max(dims.x * 0.24, shortAxis * 0.42), max(dims.y * 0.52, dims.x * 0.12));',
    '  let p = (uv - centerUv) * dims / max(radii, vec2f(1.0));',
    '  let halo = exp(-0.58 * dot(p, p));',
    '  let purpleP = p + vec2f(0.28, 0.12);',
    '  let blueP = p - vec2f(0.38, 0.08);',
    '  let violetP = p + vec2f(0.05, 0.3);',
    '  let purpleWeight = 0.36 * exp(-1.25 * dot(purpleP, purpleP));',
    '  let blueWeight = 0.29 * exp(-1.35 * dot(blueP, blueP));',
    '  let violetWeight = 0.14 * exp(-1.8 * dot(violetP, violetP));',
    '  let indigoWeight = 0.22 * halo;',
    '  let light = purpleColor.rgb * purpleColor.a * purpleWeight',
    '    + blueColor.rgb * blueColor.a * blueWeight',
    '    + violetColor.rgb * violetColor.a * violetWeight',
    '    + indigoColor.rgb * indigoColor.a * indigoWeight;',
    '  let pulse = 1.0 + intensityVariation * sin(phase);',
    '  let luminous = light * glowIntensity * pulse;',
    '  let base = backgroundColor.rgb * backgroundColor.a;',
    '  let rgb = vec3f(1.0) - (vec3f(1.0) - base) * exp(-luminous);',
    '  return vec4f(rgb, 1.0);',
    '}'
  ].join('\n');

  // De parameters zoals ze in het ontwerp op de drie elementen staan
  // (identiek op balk, navigatiebalk en aftelkader).
  var PARAMS = {
    purple: [0.43502891063690186, 0.19981519877910614, 0.9705153107643127, 1],
    blue: [0.23137255012989044, 0.5098039507865906, 0.9647058844566345, 1],
    violet: [0.7004704475402832, 0.3199275732040405, 0.9914738535881042, 1],
    indigo: [0.30980393290519714, 0.27450981736183167, 0.8980392217636108, 1],
    background: [0.023145321756601334, 0.023145321756601334, 0.10220102220773697, 1],
    glowIntensity: 0.38999998569488525,
    intensityVariation: 0.08999999612569809,
    travelStart: 0,
    travelEnd: 100,
    verticalPosition: 50,
    cycleDuration: 10.100000381469727
  };

  var reduceMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var devicePromise = null;
  var shared = null; // module, quad, pipelines per canvasformaat

  function acquireDevice() {
    if (!navigator.gpu) return Promise.reject(new Error('geen WebGPU'));
    if (!devicePromise) {
      devicePromise = navigator.gpu.requestAdapter().then(function (adapter) {
        if (!adapter) throw new Error('geen WebGPU-adapter');
        return adapter.requestDevice();
      });
      devicePromise.catch(function () { devicePromise = null; });
    }
    return devicePromise;
  }

  function sharedState(device) {
    if (shared && shared.device === device) return shared;
    var quad = device.createBuffer({ size: 6 * 4 * 4, usage: GPUBufferUsage.VERTEX, mappedAtCreation: true });
    new Float32Array(quad.getMappedRange()).set([
      -1, -1, 0, 1,
      1, -1, 1, 1,
      -1, 1, 0, 0,
      -1, 1, 0, 0,
      1, -1, 1, 1,
      1, 1, 1, 0
    ]);
    quad.unmap();
    shared = { device: device, module: device.createShaderModule({ code: WGSL }), quad: quad, pipelines: {} };
    return shared;
  }

  function pipelineFor(state, format) {
    if (!state.pipelines[format]) {
      state.pipelines[format] = state.device.createRenderPipeline({
        layout: 'auto',
        vertex: {
          module: state.module,
          entryPoint: 'vs_main',
          buffers: [{
            arrayStride: 16,
            attributes: [
              { shaderLocation: 0, format: 'float32x2', offset: 0 },
              { shaderLocation: 1, format: 'float32x2', offset: 8 }
            ]
          }]
        },
        fragment: { module: state.module, entryPoint: 'fs_main', targets: [{ format: format }] },
        primitive: { topology: 'triangle-list' }
      });
    }
    return state.pipelines[format];
  }

  function Glow(host) {
    this.host = host;
    this.canvas = host.querySelector('canvas');
    if (!this.canvas) {
      this.canvas = document.createElement('canvas');
      this.host.appendChild(this.canvas);
    }
    this.width = 1;
    this.height = 1;
    this.inView = true;
    this.raf = 0;
    this.begin = performance.now();
    this.klaar = false;
    var self = this;
    acquireDevice().then(function (device) {
      try {
        self.opzetten(device);
      } catch (e) {
        self.terugval();
      }
    }).catch(function () {
      self.terugval();
    });
  }

  // Zonder WebGPU, of als de GPU een fout meldt (shader compileert niet,
  // device verloren): canvas weg en de CSS-gloed ervoor in de plaats, zodat
  // het vlak nooit zwart of leeg blijft.
  Glow.prototype.terugval = function () {
    this.stop();
    this.klaar = false;
    this.host.classList.add('tw-bm-glow--css');
  };

  Glow.prototype.opzetten = function (device) {
    var self = this;
    this.device = device;
    this.state = sharedState(device);
    device.addEventListener('uncapturederror', function () { self.terugval(); });
    device.lost.then(function () { self.terugval(); });
    this.ctx = this.canvas.getContext('webgpu');
    if (!this.ctx) { this.host.classList.add('tw-bm-glow--css'); return; }
    this.format = navigator.gpu.getPreferredCanvasFormat();
    this.ctx.configure({ device: device, format: this.format, alphaMode: 'opaque' });
    this.uniforms = device.createBuffer({ size: 208, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    this.pipeline = pipelineFor(this.state, this.format);
    this.bindGroup = device.createBindGroup({
      layout: this.pipeline.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: { buffer: this.uniforms } }]
    });
    this.klaar = true;
    this.meet();
    if ('ResizeObserver' in window) {
      this.ro = new ResizeObserver(function () { self.meet(); });
      this.ro.observe(this.host);
    }
    if ('IntersectionObserver' in window) {
      this.io = new IntersectionObserver(function (entries) {
        self.inView = entries.some(function (e) { return e.isIntersecting; });
        self.plan();
      });
      this.io.observe(this.host);
    }
    this.plan();
  };

  Glow.prototype.meet = function () {
    // De gloed is zacht; 1,5x pixeldichtheid is ruim genoeg en spaart de GPU.
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var rect = this.host.getBoundingClientRect();
    var w = Math.max(1, Math.round(rect.width * dpr));
    var h = Math.max(1, Math.round(rect.height * dpr));
    if (w !== this.width || h !== this.height) {
      this.width = w;
      this.height = h;
      this.canvas.width = w;
      this.canvas.height = h;
      this.teken();
    }
  };

  Glow.prototype.tijd = function () {
    var duur = PARAMS.cycleDuration;
    // Zonder beweging (prefers-reduced-motion): één stilstaand beeld met het
    // licht in het midden (progress 0,5 bij een kwart cyclus).
    if (reduceMotion && reduceMotion.matches) return duur / 4;
    return ((performance.now() - this.begin) * 0.001) % duur;
  };

  Glow.prototype.teken = function () {
    if (!this.klaar || !this.host.isConnected) return;
    var w = this.width, h = this.height;
    var data = new Float32Array(52);
    data.set([this.tijd(), w, h, 0], 0);
    data.set([w, h, 0, 0], 4);
    data.set(PARAMS.purple, 8);
    data.set(PARAMS.blue, 12);
    data.set(PARAMS.violet, 16);
    data.set(PARAMS.indigo, 20);
    data.set(PARAMS.background, 24);
    data.set([PARAMS.glowIntensity, 0, 0, 0], 28);
    data.set([PARAMS.intensityVariation, 0, 0, 0], 32);
    data.set([PARAMS.travelStart, 0, 0, 0], 36);
    data.set([PARAMS.travelEnd, 0, 0, 0], 40);
    data.set([PARAMS.verticalPosition, 0, 0, 0], 44);
    data.set([PARAMS.cycleDuration, 0, 0, 0], 48);
    this.device.queue.writeBuffer(this.uniforms, 0, data);
    var encoder = this.device.createCommandEncoder();
    var pass = encoder.beginRenderPass({
      colorAttachments: [{
        view: this.ctx.getCurrentTexture().createView(),
        loadOp: 'clear',
        clearValue: { r: 0, g: 0, b: 0, a: 1 },
        storeOp: 'store'
      }]
    });
    pass.setPipeline(this.pipeline);
    pass.setBindGroup(0, this.bindGroup);
    pass.setVertexBuffer(0, this.state.quad);
    pass.draw(6);
    pass.end();
    this.device.queue.submit([encoder.finish()]);
  };

  Glow.prototype.plan = function () {
    var self = this;
    if (this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
    if (!this.klaar || !this.inView || document.hidden) return;
    if (reduceMotion && reduceMotion.matches) { this.teken(); return; }
    var lus = function () {
      if (!self.host.isConnected) { self.stop(); return; }
      self.teken();
      self.raf = requestAnimationFrame(lus);
    };
    this.raf = requestAnimationFrame(lus);
  };

  Glow.prototype.stop = function () {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    if (this.ro) this.ro.disconnect();
    if (this.io) this.io.disconnect();
  };

  var glows = [];

  function initGlow(host) {
    if (host.dataset.twBmGlow) return;
    host.dataset.twBmGlow = '1';
    glows.push(new Glow(host));
  }

  // Blacklight-knop: muispositie en spotstraal (36,5% van de breedte, zoals
  // het ontwerp) als CSS-variabelen; de stylesheet tekent de gloed.
  // De hero-knop komt uit een theme-block en kan de class niet in Liquid
  // krijgen; het script zet hem erbij zodat de stylesheet hem herkent.
  var KNOP_SELECTOR = [
    '.tw-bm-glowbtn',
    '.tw-herofig--bm .prose .button',
    '.tw-pcard .tw-pcard__button:not(.tw-pcard__button--soldout)',
    '.tw-product-row__button',
    '.tw-collection-row__button',
    '.tw-cbanner .tw-cbanner__button',
    '.tw-satc__btn',
    '.cart__right button[name="checkout"]',
    '.drawer--cart .cart-drawer__footer-inner button[name="checkout"]'
  ].join(', ');

  function initKnop(knop) {
    if (knop.dataset.twBmKnop) return;
    knop.dataset.twBmKnop = '1';
    knop.classList.add('tw-bm-glowbtn');
    function straal() {
      knop.style.setProperty('--tw-bm-r', (knop.getBoundingClientRect().width * 0.365).toFixed(1) + 'px');
    }
    function volg(e) {
      var r = knop.getBoundingClientRect();
      knop.style.setProperty('--tw-bm-mx', (e.clientX - r.left).toFixed(1) + 'px');
      knop.style.setProperty('--tw-bm-my', (e.clientY - r.top).toFixed(1) + 'px');
    }
    straal();
    // Zonder hover (touch) drijft de spot via de stylesheet; de muisvolger
    // is daar alleen ruis.
    if (!(window.matchMedia && window.matchMedia('(hover: none)').matches)) {
      knop.addEventListener('pointerenter', volg);
      knop.addEventListener('pointermove', volg);
    }
    if ('ResizeObserver' in window) new ResizeObserver(straal).observe(knop);
  }

  // Herovideo (Operation Blacklight): desktop en mobiel staan allebei met
  // preload="none" in de HTML. Alleen de zichtbare (display != none) laadt
  // en speelt; wisselt de breedte van kant, dan pauzeert de ene en start de
  // andere. Bij prefers-reduced-motion blijft het stilstaande beeld (poster).
  var videos = [];

  function initVideo(video) {
    if (video.dataset.twBmVideoInit) return;
    video.dataset.twBmVideoInit = '1';
    videos.push(video);
    planVideo(video);
  }

  function planVideo(video) {
    var zichtbaar = video.getClientRects().length > 0;
    var stil = reduceMotion && reduceMotion.matches;
    if (zichtbaar && !stil) {
      if (video.preload === 'none') video.preload = 'auto';
      var p = video.play();
      if (p && p.catch) p.catch(function () {});
    } else if (!video.paused) {
      video.pause();
    }
  }

  function planVideos() {
    videos.forEach(planVideo);
  }

  function init(root) {
    var scope = root && root.querySelectorAll ? root : document;
    scope.querySelectorAll('.tw-bm-glow').forEach(initGlow);
    scope.querySelectorAll(KNOP_SELECTOR).forEach(initKnop);
    scope.querySelectorAll('video[data-tw-bm-video]').forEach(initVideo);
  }

  if (window.matchMedia) {
    var mobielQuery = window.matchMedia('(max-width: 999px)');
    if (mobielQuery.addEventListener) mobielQuery.addEventListener('change', planVideos);
  }

  document.addEventListener('visibilitychange', function () {
    glows.forEach(function (g) { g.plan(); });
  });
  if (reduceMotion && reduceMotion.addEventListener) {
    reduceMotion.addEventListener('change', function () {
      glows.forEach(function (g) { g.plan(); });
      planVideos();
    });
  }
  document.addEventListener('shopify:section:load', function (e) { init(e.target); });

  // Nieuwe knoppen en gloedvlakken na een sectie-herlaad, quick-add of
  // filterwissel: één keer per frame het hele document nalopen.
  var gepland = false;
  new MutationObserver(function () {
    if (gepland) return;
    gepland = true;
    requestAnimationFrame(function () { gepland = false; init(document); });
  }).observe(document.documentElement, { childList: true, subtree: true });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { init(document); });
  } else {
    init(document);
  }

  window.TwBlackMonth = { init: init, glows: glows };
})();
