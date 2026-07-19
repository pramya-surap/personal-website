/* ============================================================
   Pramya Surapaneni — portfolio
   Dark lab-bench theme. Realistic 3D PCB lives in the hero
   only (fades out on scroll). Interactive components are
   surfaced through projected HTML markers — visibly clickable.
   GSAP ScrollTrigger + SplitText everywhere else.
   ============================================================ */

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const hasGsap = typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined';
if (hasGsap) gsap.registerPlugin(ScrollTrigger, typeof SplitText !== 'undefined' ? SplitText : undefined);

if (hasGsap) {
  // Mobile browsers fire 'resize' when their address bar hides/shows while
  // scrolling — if that resize happens deep in the page, ScrollTrigger can
  // recalculate every trigger's start/end using the current (non-zero)
  // scroll position as a bad baseline, corrupting them into large negative
  // offsets. This was reproduced directly (a trigger's start read -7330
  // instead of 0) and is the likely cause of hero content going missing
  // after scrolling. `ignoreMobileResize` is GSAP's documented fix.
  ScrollTrigger.config({ ignoreMobileResize: true });

  // Belt-and-suspenders: re-measure everything once the page is fully
  // settled — after web fonts swap in (Fraunces affects the height of
  // nearly every heading on the page) and after window 'load' (lazy
  // project images finish and can shift section heights). Either event
  // firing after ScrollTrigger's first pass would otherwise leave every
  // trigger's cached pixel boundaries stale.
  if (document.fonts?.ready) document.fonts.ready.then(() => ScrollTrigger.refresh());
  addEventListener('load', () => ScrollTrigger.refresh());
}

/* ============ THREE.JS — realistic purple PCB (hero only) ============ */
(function initThree() {
  if (typeof THREE === 'undefined') return;

  const canvas = document.getElementById('bg-3d');
  const tip = document.getElementById('pcb-tip');
  const markersWrap = document.getElementById('pcb-markers');
  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 100);
  camera.position.set(0, 0.6, 8);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 1.3);
  key.position.set(3, 6, 5);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x8b5cf6, 0.35);
  fill.position.set(-4, 2, -3);
  scene.add(fill);

  const goldMat = () => new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.9, roughness: 0.28 });
  const blackIC = () => new THREE.MeshStandardMaterial({ color: 0x14101c, roughness: 0.4, metalness: 0.25 });
  const silver = () => new THREE.MeshStandardMaterial({ color: 0xb9bac6, metalness: 0.92, roughness: 0.25 });

  const BOARD_W = 4.4, BOARD_D = 3.1;

  /* ---- board-top texture: solder mask, routed traces, pads, silkscreen ---- */
  function makeBoardTexture() {
    const W = 1024, H = 720;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    const u = (x) => ((x + BOARD_W / 2) / BOARD_W) * W;
    const v = (z) => ((z + BOARD_D / 2) / BOARD_D) * H;

    // solder mask
    g.fillStyle = '#33175f';
    g.fillRect(0, 0, W, H);

    // copper pour zones (slightly lighter mask over copper)
    g.fillStyle = 'rgba(122, 78, 210, 0.16)';
    g.beginPath(); g.roundRect(30, 30, 380, 300, 14); g.fill();
    g.beginPath(); g.roundRect(560, 380, 430, 310, 14); g.fill();

    // routed traces with 45° bends
    const route = (pts, w = 4, alpha = 0.95) => {
      g.strokeStyle = `rgba(214, 165, 70, ${alpha})`;
      g.lineWidth = w;
      g.lineJoin = 'round';
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(u(pts[0][0]), v(pts[0][1]));
      for (let i = 1; i < pts.length; i++) g.lineTo(u(pts[i][0]), v(pts[i][1]));
      g.stroke();
    };

    // fan-out from the MCU at (-0.55, 0) to the peripherals
    route([[-0.05, -0.1], [0.5, -0.1], [0.8, -0.4], [1.6, -0.4], [1.85, -0.15], [1.95, -0.15]]); // → USB
    route([[-0.05, 0.12], [0.45, 0.12], [0.7, 0.45], [0.7, 1.0], [0.75, 1.08]]);                 // → D1
    route([[-0.05, 0.02], [0.55, 0.02], [0.9, 0.5], [0.9, 1.0], [1.0, 1.08]]);                   // → D2
    route([[-0.05, 0.22], [0.4, 0.22], [1.1, 0.75], [1.25, 1.08]]);                              // → D3
    route([[-0.05, 0.32], [0.3, 0.32], [1.35, 0.9], [1.5, 1.08]]);                               // → D4
    route([[-1.05, -0.12], [-1.35, -0.4], [-1.62, -0.62]]);                                      // → crystal
    route([[-1.05, 0.1], [-1.4, 0.42], [-1.62, 0.68]]);                                          // → caps
    route([[-0.85, -0.5], [-0.5, -0.9], [0.2, -0.9], [0.45, -1.2], [0.45, -1.28]]);              // → header
    route([[-0.3, -0.5], [0.0, -0.85], [0.6, -0.85], [0.85, -1.2]], 3, 0.75);
    route([[-1.05, 0.3], [-1.5, 0.85], [-1.5, 1.2]], 3, 0.7);
    route([[1.95, 0.15], [1.5, 0.5], [1.2, 0.5], [0.95, 0.3], [0.3, 0.3]], 3, 0.8);
    route([[-0.55, -0.62], [-0.55, -1.0], [-1.2, -1.25]], 3, 0.7);

    // vias
    for (const [x, z] of [[-1.35, -0.4], [0.7, 0.45], [0.9, 0.5], [-0.5, -0.9], [1.5, 0.5], [-1.4, 0.42], [0.3, 0.32], [1.2, 0.5], [-1.5, 0.85]]) {
      g.fillStyle = '#d6a546';
      g.beginPath(); g.arc(u(x), v(z), 6, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#241245';
      g.beginPath(); g.arc(u(x), v(z), 2.6, 0, Math.PI * 2); g.fill();
    }

    // silkscreen
    const silk = 'rgba(236, 233, 246, 0.85)';
    g.strokeStyle = silk;
    g.fillStyle = silk;
    g.lineWidth = 2;

    // board outline keepout
    g.strokeRect(14, 14, W - 28, H - 28);

    // component courtyards + reference designators
    const box = (x, z, w, h, label, lx = 12, lz = -8) => {
      g.strokeRect(u(x) - w / 2, v(z) - h / 2, w, h);
      g.font = '600 17px monospace';
      g.fillText(label, u(x) - w / 2 + lx, v(z) - h / 2 + lz);
    };
    box(-0.55, 0, 150, 150, 'U1', -2, -6);
    box(1.98, 0, 90, 90, 'J1', -30, 20);
    box(0.6, -1.3, 200, 46, 'J2', -2, -6);
    box(-1.65, -0.7, 62, 34, 'Y1', -2, -6);
    box(-1.55, 0.78, 100, 46, 'C1 C2', -2, -6);
    box(1.12, 1.15, 210, 40, 'D1  D2  D3  D4', -2, -6);

    // title block
    g.font = '600 26px monospace';
    g.fillText('PRAMYA-2029', 40, H - 66);
    g.font = '400 18px monospace';
    g.fillText('DUKE ECE+CS · CLASS OF 2029', 40, H - 40);
    g.font = '400 15px monospace';
    g.textAlign = 'right';
    g.fillText('pramya.surapaneni@duke.edu', W - 40, H - 40);
    g.textAlign = 'left';

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 8;
    return tex;
  }

  /* ---- the board ---- */
  const board = new THREE.Group();

  const maskSide = new THREE.MeshStandardMaterial({ color: 0x2a1250, roughness: 0.5 });
  const baseMats = [maskSide, maskSide,
    new THREE.MeshStandardMaterial({ map: makeBoardTexture(), roughness: 0.42, metalness: 0.1 }),
    maskSide, maskSide, maskSide];
  const base = new THREE.Mesh(new THREE.BoxGeometry(BOARD_W, 0.09, BOARD_D), baseMats);
  board.add(base);

  // mounting holes: gold annular ring + dark bore
  [[-2.0, -1.35], [2.0, -1.35], [-2.0, 1.35], [2.0, 1.35]].forEach(([x, z]) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.028, 12, 24), goldMat());
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, 0.048, z);
    board.add(ring);
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 16),
      new THREE.MeshStandardMaterial({ color: 0x0a0813, roughness: 0.9 }));
    bore.position.set(x, 0, z);
    board.add(bore);
  });

  /* ---- MCU (U1): QFP with silkscreen top + gull-wing pins ---- */
  const mcuTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#14101c';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#ece9f6';
    g.font = '600 32px monospace';
    g.textAlign = 'center';
    g.fillText('PRAMYA', 128, 104);
    g.fillText('-2029', 128, 144);
    g.fillStyle = '#8d84b5';
    g.font = '400 19px monospace';
    g.fillText('DUKE ECE+CS', 128, 186);
    g.fillStyle = '#cfc6ec';
    g.beginPath(); g.arc(42, 42, 9, 0, Math.PI * 2); g.fill(); // pin-1 dot
    return new THREE.CanvasTexture(c);
  })();

  const mcu = new THREE.Mesh(
    new THREE.BoxGeometry(1.05, 0.1, 1.05),
    [blackIC(), blackIC(), new THREE.MeshStandardMaterial({ map: mcuTex, roughness: 0.4 }), blackIC(), blackIC(), blackIC()]
  );
  mcu.position.set(-0.55, 0.1, 0);
  board.add(mcu);

  for (let i = 0; i < 9; i++) {
    const off = -0.44 + i * 0.11;
    [[off, 0.585, false], [off, -0.585, false], [0.585, off, true], [-0.585, off, true]].forEach(([a, b, rotated]) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.03, 0.09), goldMat());
      p.position.set(mcu.position.x + (rotated ? b : a), 0.062, rotated ? a : b);
      if (rotated) p.rotation.y = Math.PI / 2;
      board.add(p);
    });
  }

  /* ---- USB-C (J1) at the right edge ---- */
  const usb = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.11, 0.36), silver());
  usb.position.set(2.05, 0.1, 0);
  board.add(usb);
  const usbSlot = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.24),
    new THREE.MeshStandardMaterial({ color: 0x0a0813, roughness: 0.8 }));
  usbSlot.position.set(2.23, 0.1, 0);
  board.add(usbSlot);

  /* ---- GPIO header (J2) along the back edge ---- */
  const headerBase = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.08, 0.14), blackIC());
  headerBase.position.set(0.6, 0.085, -1.3);
  board.add(headerBase);
  for (let i = 0; i < 8; i++) {
    const pinCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.22, 8), goldMat());
    pinCyl.position.set(0.25 + i * 0.1, 0.2, -1.3);
    board.add(pinCyl);
  }

  /* ---- crystal (Y1) ---- */
  const xtal = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.15), silver());
  xtal.position.set(-1.65, 0.085, -0.7);
  board.add(xtal);

  /* ---- electrolytic caps (C1, C2) ---- */
  [[-1.72, 0.78], [-1.42, 0.78]].forEach(([x, z]) => {
    const capBody = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.26, 20),
      new THREE.MeshStandardMaterial({ color: 0x1c1830, roughness: 0.35, metalness: 0.3 }));
    capBody.position.set(x, 0.18, z);
    board.add(capBody);
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 20), silver());
    capTop.position.set(x, 0.315, z);
    board.add(capTop);
  });

  /* ---- SMD passives (tiny two-terminal parts) ---- */
  const smdSpots = [[0.35, 0.62], [0.55, 0.62], [-0.1, -0.72], [0.12, -0.72], [1.45, -0.75], [1.45, -0.55], [-1.15, 1.1], [-0.9, 1.1], [1.7, 0.75], [0.05, 1.05]];
  smdSpots.forEach(([x, z], i) => {
    const bodyMat = new THREE.MeshStandardMaterial({ color: i % 3 === 0 ? 0x8a6b3a : 0x23202e, roughness: 0.5 });
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.035, 0.06), bodyMat);
    if (i % 2) r.rotation.y = Math.PI / 2;
    r.position.set(x, 0.065, z);
    board.add(r);
    [-0.052, 0.052].forEach((dx) => {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.037, 0.062), silver());
      cap.position.set(x + (r.rotation.y ? 0 : dx), 0.065, z + (r.rotation.y ? dx : 0));
      if (r.rotation.y) cap.rotation.y = Math.PI / 2;
      board.add(cap);
    });
  });

  /* ---- SMD status LEDs (D1–D4) ---- */
  const ledColors = [0x22c55e, 0xf59e0b, 0xa78bfa, 0x22d3ee];
  const leds = ledColors.map((col, i) => {
    const baseLed = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xd8d4e4, roughness: 0.4 }));
    baseLed.position.set(0.75 + i * 0.25, 0.065, 1.12);
    board.add(baseLed);
    const dome = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.035, 0.09),
      new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.2, roughness: 0.3 }));
    dome.position.set(0.75 + i * 0.25, 0.1, 1.12);
    dome.userData.speed = 1 + i * 0.45;
    board.add(dome);
    return dome;
  });

  board.rotation.x = 0.52;
  scene.add(board);

  /* ---- projected hotspot markers (the visible, clickable affordance) ---- */
  const hotspots = [
    { local: new THREE.Vector3(-0.55, 0.18, 0), label: 'U1 · PRAMYA-2029 SoC', detail: 'ECE + CS, Duke University', target: '#skills', click: 'view pinout →' },
    { local: new THREE.Vector3(2.05, 0.2, 0), label: 'J1 · USB-C / UART', detail: 'the fastest interface to my inbox', target: '#contact', click: 'get in touch →' },
    { local: new THREE.Vector3(1.12, 0.2, 1.12), label: 'D1–D4 · status LEDs', detail: 'LED pacing system — 17% better pace consistency at Duke Track', target: '#projects', click: 'see projects →' },
    { local: new THREE.Vector3(-1.65, 0.18, -0.7), label: 'Y1 · 32.768 kHz crystal', detail: '3 publications on neural tsunami simulation', target: '#publications', click: 'see datasheets →' },
    { local: new THREE.Vector3(-1.57, 0.34, 0.78), label: 'C1 C2 · bulk caps', detail: 'power & hardware — Serv Technologies, Siemens', target: '#experience', click: 'see experience →' },
    { local: new THREE.Vector3(0.6, 0.28, -1.3), label: 'J2 · GPIO header', detail: 'the human behind the board', target: '#about', click: 'about me →' },
  ];

  if (markersWrap) {
    hotspots.forEach((h) => {
      const m = document.createElement('button');
      m.className = 'pcb-marker';
      m.setAttribute('aria-label', h.label);
      m.addEventListener('mouseenter', () => {
        if (!tip) return;
        tip.innerHTML = `<strong>${h.label}</strong> — ${h.detail}<span class="tip-click">click: ${h.click}</span>`;
        tip.classList.add('show');
      });
      m.addEventListener('mouseleave', () => tip && tip.classList.remove('show'));
      m.addEventListener('click', () => {
        document.querySelector(h.target)?.scrollIntoView({ behavior: 'smooth' });
        tip && tip.classList.remove('show');
      });
      markersWrap.appendChild(m);
      h.el = m;
    });
  }

  /* ---- state ---- */
  let heroP = 0, mouseX = 0, mouseY = 0;
  const small = () => innerWidth < 1000;

  const updateProgress = () => {
    heroP = Math.min(1, Math.max(0, scrollY / (innerHeight * 0.85)));
  };
  addEventListener('scroll', updateProgress, { passive: true });
  updateProgress();

  addEventListener('pointermove', (e) => {
    mouseX = (e.clientX / innerWidth) * 2 - 1;
    mouseY = (e.clientY / innerHeight) * 2 - 1;
    if (tip && tip.classList.contains('show')) {
      tip.style.transform = `translate(${Math.min(e.clientX + 16, innerWidth - 290)}px, ${e.clientY + 16}px)`;
    }
  }, { passive: true });

  addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  const clock = new THREE.Clock();
  const proj = new THREE.Vector3();

  function renderFrame() {
    // once the hero is fully scrolled past, the scene goes idle — but we keep
    // calling renderer.render() every frame regardless. Skipping it entirely
    // left the WebGL canvas's compositor layer stale after a big, fast scroll
    // jump (e.g. clicking "Home" from deep in the page): the layer just never
    // got told to repaint, so old content stayed visually stuck on screen
    // even though scrollY and the DOM were both correct. Always rendering is
    // cheap (the scene is tiny) and guarantees the layer never goes stale.
    const visible = heroP < 1;
    canvas.style.opacity = String(1 - heroP);
    if (markersWrap) {
      markersWrap.style.opacity = String(1 - heroP * 1.6);
      markersWrap.style.visibility = heroP > 0.55 ? 'hidden' : 'visible';
    }

    const t = clock.getElapsedTime() * (reducedMotion ? 0.15 : 1);

    // the board is parked in the hero — it only breathes and tilts
    const homeX = small() ? 0 : 2.35;
    const homeY = (small() ? -2.7 : 0.1) - heroP * 3.5 + Math.sin(t * 0.5) * 0.06;
    board.position.x += (homeX - board.position.x) * 0.06;
    board.position.y += (homeY - board.position.y) * 0.06;
    const sc = small() ? 0.6 : 0.92;
    board.scale.setScalar(board.scale.x + (sc - board.scale.x) * 0.06);

    board.rotation.y += ((-0.35 + mouseX * 0.22 + Math.sin(t * 0.25) * 0.05) - board.rotation.y) * 0.05;
    board.rotation.x += ((0.52 + mouseY * 0.1) - board.rotation.x) * 0.05;

    leds.forEach((led, i) => {
      led.material.emissiveIntensity = 0.5 + Math.abs(Math.sin(t * led.userData.speed + i * 1.3)) * 1.5;
    });

    camera.position.x += (mouseX * 0.25 - camera.position.x) * 0.05;
    camera.position.y += ((0.6 - mouseY * 0.2) - camera.position.y) * 0.05;
    camera.lookAt(small() ? 0 : 1.1, 0, 0);

    renderer.render(scene, camera);

    // project hotspot markers to screen space
    hotspots.forEach((h) => {
      if (!h.el) return;
      proj.copy(h.local);
      board.localToWorld(proj);
      proj.project(camera);
      const behind = proj.z > 1;
      h.el.style.display = behind ? 'none' : 'grid';
      if (!behind) {
        h.el.style.left = `${((proj.x + 1) / 2) * innerWidth}px`;
        h.el.style.top = `${((-proj.y + 1) / 2) * innerHeight}px`;
      }
    });
  }

  window.__renderFrame = renderFrame; // lets headless previews paint a frame

  (function animate() {
    requestAnimationFrame(animate);
    renderFrame();
  })();
})();

/* ============ BOOT LOG ============ */
(function initBootLog() {
  const el = document.getElementById('boot-text');
  if (!el) return;

  const lines = [
    '[ 0.000 ] power-on reset — <span class="val">pramya-2029</span>',
    '[ 0.412 ] mounting /duke/ece_cs ......... <span class="ok">ok</span>',
    '[ 1.204 ] loading siemens_healthineers.bin <span class="ok">ok</span>',
    '[ 2.001 ] publications indexed: <span class="val">3</span>',
    '[ 2.310 ] duke track LEDs ............ <span class="ok">blinking</span>',
    '[ 3.141 ] ready. scroll to continue',
  ];

  if (reducedMotion) {
    el.innerHTML = lines.join('\n') + '<span class="cur"> ▊</span>';
    return;
  }

  let li = 0, ci = 0, out = '';
  function type() {
    if (li >= lines.length) {
      el.innerHTML = out + '<span class="cur"> ▊</span>';
      return;
    }
    const plain = lines[li].replace(/<[^>]+>/g, '');
    ci++;
    if (ci >= plain.length) {
      out += lines[li] + '\n';
      el.innerHTML = out + '<span class="cur">▊</span>';
      li++; ci = 0;
      setTimeout(type, 260);
    } else {
      el.innerHTML = out + plain.slice(0, ci) + '<span class="cur">▊</span>';
      setTimeout(type, 14 + Math.random() * 22);
    }
  }
  setTimeout(type, 600);
})();

/* ============ REPAINT WATCHDOG ============
   Defensive fix for a reproduced bug: a large, fast scroll jump (e.g.
   clicking "Home" in the nav from deep in the page) could leave the
   compositor showing a stale frame — DOM/scrollY were correct, but the
   painted pixels weren't. Forcing a synchronous reflow right after any
   scroll is a cheap, well-known way to make the browser recommit a fresh
   frame regardless of which layer caused the staleness. */
(function initRepaintWatchdog() {
  let ticking = false;
  addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      void document.body.offsetHeight;
      ticking = false;
    });
  }, { passive: true });
})();

/* ============ SIGNAL RAIL ============ */
(function initRail() {
  const fill = document.querySelector('.rail-fill');
  const pulse = document.querySelector('.rail-pulse');
  if (!fill || !pulse) return;

  const update = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    const p = max > 0 ? Math.min(1, scrollY / max) : 0;
    fill.style.transform = `translateX(-50%) scaleY(${p})`;
    pulse.style.top = `calc(8vh + ${p * 84}vh)`;
  };
  addEventListener('scroll', update, { passive: true });
  update();
})();

/* ============ CUSTOM CURSOR ============ */
(function initCursor() {
  if (!hasGsap || !window.matchMedia('(hover: hover)').matches) return;
  const dot = document.getElementById('cursor-dot');
  const ring = document.getElementById('cursor-ring');
  if (!dot || !ring) return;

  const dotX = gsap.quickSetter(dot, 'x', 'px');
  const dotY = gsap.quickSetter(dot, 'y', 'px');
  const ringX = gsap.quickTo(ring, 'x', { duration: 0.35, ease: 'power3' });
  const ringY = gsap.quickTo(ring, 'y', { duration: 0.35, ease: 'power3' });

  addEventListener('mousemove', (e) => {
    dotX(e.clientX); dotY(e.clientY);
    ringX(e.clientX); ringY(e.clientY);
  }, { passive: true });

  document.querySelectorAll('a, button').forEach((el) => {
    el.addEventListener('mouseenter', () => ring.classList.add('is-hover'));
    el.addEventListener('mouseleave', () => ring.classList.remove('is-hover'));
  });
})();

/* ============ NAV + SCROLLSPY (drives rail vias too) ============ */
(function initNav() {
  const nav = document.getElementById('navbar');
  const toggle = document.querySelector('.nav-toggle');
  const links = document.querySelector('.nav-links');

  addEventListener('scroll', () => {
    nav.classList.toggle('scrolled', scrollY > 40);
  }, { passive: true });

  toggle.addEventListener('click', () => {
    toggle.classList.toggle('open');
    links.classList.toggle('open');
  });

  links.querySelectorAll('a').forEach((a) =>
    a.addEventListener('click', () => {
      toggle.classList.remove('open');
      links.classList.remove('open');
    })
  );

  const sections = document.querySelectorAll('section[id]');
  const navLinks = document.querySelectorAll('.nav-link');
  const vias = document.querySelectorAll('.rail-via');
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const id = entry.target.id;
      navLinks.forEach((l) =>
        l.classList.toggle('active', l.getAttribute('href') === `#${id}`)
      );
      vias.forEach((v) => v.classList.toggle('active', v.dataset.target === id));
    });
  }, { rootMargin: '-45% 0px -45% 0px' });
  sections.forEach((s) => spy.observe(s));
})();

/* ============ SKILLS PINOUT PROBE ============ */
(function initPinout() {
  const probe = document.getElementById('probe-text');
  const left = document.querySelectorAll('.dip-left .pin');
  const right = document.querySelectorAll('.dip-right .pin');
  if (!probe || !left.length) return;

  // DIP numbering: 1–8 down the left, 16–9 down the right
  const wire = (pin, n) => {
    const show = () => {
      const label = pin.querySelector('.pin-label').textContent;
      probe.textContent = `PIN ${String(n).padStart(2, '0')} · ${label} — ${pin.dataset.detail}`;
    };
    pin.addEventListener('mouseenter', show);
    pin.addEventListener('focus', show);
    pin.addEventListener('click', show);
  };
  left.forEach((pin, i) => wire(pin, i + 1));
  right.forEach((pin, i) => wire(pin, 16 - i));
})();

/* ============ ROLE WORD FLIPPER ============ */
(function initRoleFlip() {
  const words = document.querySelectorAll('.role-word');
  if (!words.length || reducedMotion || !hasGsap) return;

  let idx = 0;
  gsap.set(words, { opacity: 0, rotateX: -90 });
  gsap.set(words[0], { opacity: 1, rotateX: 0 });

  setInterval(() => {
    const current = words[idx];
    idx = (idx + 1) % words.length;
    const next = words[idx];
    // hard-reset so throttled/background tabs can't stack words
    gsap.killTweensOf(words);
    gsap.set(words, { opacity: 0, rotateX: -90 });
    gsap.set(current, { opacity: 1, rotateX: 0 });
    gsap.to(current, { rotateX: 90, opacity: 0, duration: 0.5, ease: 'power2.in' });
    gsap.fromTo(next,
      { rotateX: -90, opacity: 0 },
      { rotateX: 0, opacity: 1, duration: 0.6, delay: 0.35, ease: 'back.out(1.8)' });
  }, 2800);
})();

/* ============ MAGNETIC BUTTONS ============ */
(function initMagnetic() {
  if (reducedMotion || !hasGsap || !window.matchMedia('(hover: hover)').matches) return;

  document.querySelectorAll('[data-magnetic]').forEach((el) => {
    const strength = 24;
    el.addEventListener('mousemove', (e) => {
      const r = el.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width - 0.5) * strength;
      const y = ((e.clientY - r.top) / r.height - 0.5) * strength;
      gsap.to(el, { x, y, duration: 0.4, ease: 'power3.out' });
    });
    el.addEventListener('mouseleave', () => {
      gsap.to(el, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1, 0.45)' });
    });
  });
})();

/* ============ SCROLL ANIMATIONS ============ */
(function initScroll() {
  if (!hasGsap || reducedMotion) return;

  gsap.to('#progress-bar', {
    scaleX: 1,
    ease: 'none',
    scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: 0.3 },
  });

  // Hero intro: char cascade on plain line; gradient line reveals whole.
  // SplitText measures character positions from the rendered font, so
  // splitting before Fraunces has actually loaded produces garbled,
  // mispositioned characters (confirmed via a "SplitText called before
  // fonts loaded" console warning) — wait for fonts.ready first. Until then
  // the name just renders normally via CSS, so nothing is ever invisible.
  const runSplit = () => {
    const split = new SplitText('.hero-name .split-line:not(.hero-name-accent)', { type: 'chars' });
    gsap.from(split.chars, {
      yPercent: 120,
      rotateX: -70,
      opacity: 0,
      duration: 1,
      stagger: 0.035,
      ease: 'power4.out',
    });
    // wrapping every character in its own span can nudge .hero-name's
    // layout — re-measure right away so no trigger's start/end is left
    // pointing at pre-split (and therefore wrong) pixel positions.
    ScrollTrigger.refresh();
  };
  if (typeof SplitText !== 'undefined') {
    if (document.fonts && document.fonts.status !== 'loaded') {
      document.fonts.ready.then(runSplit);
    } else {
      gsap.delayedCall(0.15, runSplit);
    }
  } else {
    gsap.from('.hero-name .split-line:not(.hero-name-accent)', { y: 40, opacity: 0, duration: 1, ease: 'power4.out' });
  }
  gsap.from('.hero-name-accent', {
    y: 60, opacity: 0, skewY: 3, duration: 1.1, ease: 'power4.out', delay: 0.45,
  });

  gsap.from('#home [data-reveal]', {
    y: 30, opacity: 0, duration: 0.9, stagger: 0.1, delay: 0.7, ease: 'power3.out',
  });

  gsap.to('.hero-copy', {
    yPercent: -12,
    opacity: 0,
    ease: 'none',
    scrollTrigger: { trigger: '#home', start: 'top top', end: 'bottom 35%', scrub: true },
  });

  // Ambient blobs drift
  gsap.to('.blob-a', {
    yPercent: 30, xPercent: -12, ease: 'none',
    scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: 1 },
  });
  gsap.to('.blob-b', {
    yPercent: -40, xPercent: 16, ease: 'none',
    scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: 1 },
  });

  // Ghost numerals parallax (CSS var on the section)
  gsap.utils.toArray('section[data-num]').forEach((sec) => {
    gsap.fromTo(sec,
      { '--numY': '90px' },
      {
        '--numY': '-90px',
        ease: 'none',
        scrollTrigger: { trigger: sec, start: 'top bottom', end: 'bottom top', scrub: 1 },
      });
  });

  // Generic reveals
  gsap.utils.toArray('section:not(#home) [data-reveal]').forEach((el) => {
    gsap.from(el, {
      y: 45, opacity: 0, duration: 0.9, ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 85%' },
    });
  });

  // Experience cards snap in from Z-depth like modules seating in a chain
  gsap.utils.toArray('.exp-card').forEach((card) => {
    gsap.from(card, {
      opacity: 0, rotateX: -26, z: -170, y: 70,
      transformOrigin: '50% 0%',
      duration: 1.05, ease: 'back.out(1.15)',
      scrollTrigger: { trigger: card, start: 'top 85%' },
    });
  });

  // Publications cascade
  gsap.utils.toArray('.pub-row').forEach((row, idx) => {
    gsap.from(row, {
      x: -60, opacity: 0, duration: 0.8, delay: idx * 0.08, ease: 'power3.out',
      scrollTrigger: { trigger: row, start: 'top 88%' },
    });
  });

  // Pinout: pins solder in from each side
  gsap.from('.dip-left .pin', {
    x: -40, opacity: 0, duration: 0.6, stagger: 0.05, ease: 'power3.out',
    scrollTrigger: { trigger: '.dip', start: 'top 80%' },
  });
  gsap.from('.dip-right .pin', {
    x: 40, opacity: 0, duration: 0.6, stagger: 0.05, ease: 'power3.out',
    scrollTrigger: { trigger: '.dip', start: 'top 80%' },
  });

  // Stat counters
  gsap.utils.toArray('.stat-num[data-count]').forEach((el) => {
    const target = parseInt(el.dataset.count, 10);
    const obj = { val: 0 };
    gsap.to(obj, {
      val: target, duration: 1.6, ease: 'power2.out',
      scrollTrigger: { trigger: el, start: 'top 90%' },
      onUpdate: () => { el.textContent = Math.round(obj.val).toLocaleString(); },
    });
  });

  // Pinned horizontal projects gallery (desktop only)
  ScrollTrigger.matchMedia({
    '(min-width: 901px)': function () {
      const track = document.querySelector('.projects-track');
      const pin = document.querySelector('.projects-pin');
      if (!track || !pin) return;

      const getDistance = () => track.scrollWidth - innerWidth + innerWidth * 0.08;

      const scrollTween = gsap.to(track, {
        x: () => -getDistance(),
        ease: 'none',
        scrollTrigger: {
          trigger: pin,
          start: 'top top',
          end: () => `+=${getDistance()}`,
          pin: true,
          scrub: 0.6,
          invalidateOnRefresh: true,
        },
      });

      gsap.utils.toArray('.project-panel').forEach((panel) => {
        gsap.from(panel, {
          rotateY: 10, scale: 0.94, opacity: 0.35,
          ease: 'none',
          scrollTrigger: {
            trigger: panel,
            containerAnimation: scrollTween,
            start: 'left 95%',
            end: 'left 60%',
            scrub: true,
          },
        });
      });
    },
    '(max-width: 900px)': function () {
      gsap.utils.toArray('.project-panel').forEach((panel) => {
        gsap.from(panel, {
          y: 70, opacity: 0, duration: 0.9, ease: 'power3.out',
          scrollTrigger: { trigger: panel, start: 'top 88%' },
        });
      });
    },
  });

})();

/* ============ ABOUT — exploded layer stack ============ */
(function initLayerStack() {
  const stack = document.getElementById('layer-stack');
  const scene = document.getElementById('stack-scene');
  if (!stack || !scene) return;

  // legend hover lifts the matching ply
  document.querySelectorAll('.stack-legend li').forEach((row) => {
    const layer = stack.querySelector(`.layer[data-l="${row.dataset.l}"]`);
    if (!layer) return;
    row.addEventListener('mouseenter', () => {
      layer.classList.add('lift');
      layer.style.setProperty('--lift', 1);
    });
    row.addEventListener('mouseleave', () => {
      layer.classList.remove('lift');
      layer.style.setProperty('--lift', 0);
    });
  });

  if (reducedMotion || !hasGsap) {
    stack.style.setProperty('--explode', 0.7);
    return;
  }

  // scroll delaminates the board
  gsap.fromTo(stack,
    { '--explode': 0 },
    {
      '--explode': 1,
      ease: 'none',
      scrollTrigger: { trigger: '#about', start: 'top 75%', end: 'center 35%', scrub: 0.6 },
    });

  // gentle mouse tilt on the whole stack
  if (window.matchMedia('(hover: hover)').matches) {
    scene.addEventListener('mousemove', (e) => {
      const r = scene.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      gsap.to(stack, {
        rotateX: 58 - py * 10,
        rotateZ: -32 + px * 10,
        duration: 0.5,
        ease: 'power2.out',
      });
    });
    scene.addEventListener('mouseleave', () => {
      gsap.to(stack, { rotateX: 58, rotateZ: -32, duration: 0.8, ease: 'elastic.out(1, 0.5)' });
    });
  }
})();

/* ============ EXPERIENCE — signal-chain connectors ============ */
(function initExpChain() {
  if (!hasGsap || reducedMotion) return;

  gsap.utils.toArray('.exp-link').forEach((link) => {
    const fill = link.querySelector('.link-fill');
    const dot = link.querySelector('.link-dot');
    gsap.fromTo(fill,
      { scaleY: 0 },
      {
        scaleY: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: link,
          start: 'top 88%',
          end: 'bottom 55%',
          scrub: 0.4,
          onUpdate: (self) => {
            link.classList.toggle('live', self.progress > 0 && self.progress < 1);
            dot.style.top = `calc(6px + ${self.progress} * (100% - 12px))`;
          },
        },
      });
  });
})();

/* ============ CONTACT — reveal-email interaction ============ */
(function initEmailReveal() {
  const btn = document.getElementById('email-reveal');
  if (!btn) return;
  const email = btn.dataset.email;
  const textEl = btn.querySelector('.email-reveal-text');
  let revealed = false;

  function copy(text) {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    } else {
      // clipboard API unavailable (older browser / non-secure context) —
      // fall back to a hidden textarea + execCommand so copy still works
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (err) { /* no-op */ }
      document.body.removeChild(ta);
    }
  }

  btn.addEventListener('click', () => {
    if (!revealed) {
      revealed = true;
      btn.classList.add('revealed');
      textEl.textContent = email;
      copy(email);
      btn.classList.add('copied');
      setTimeout(() => btn.classList.remove('copied'), 1800);
    } else {
      window.location.href = `mailto:${email}`;
    }
  });
})();

/* ============ INTERACTIVE CIRCUIT BACKGROUND ============
   A second, abstract circuit canvas that runs the whole page (not just the
   hero). It fades in as the realistic 3D PCB fades out, then stays as the
   ambient backdrop: a soft gold/lavender "probe" spotlight follows the
   cursor and reveals the traces underneath it, plus a few slow ambient
   pulses so the board still feels alive when the cursor is still. */
(function initCircuitBackground() {
  const canvas = document.getElementById('bg-circuit');
  if (!canvas || typeof canvas.getContext !== 'function') return;
  const ctx = canvas.getContext('2d');

  let w, h, dpr;
  let paths = [];

  function seededRandom(seed) {
    let s = seed;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  }

  function buildPaths() {
    const rnd = seededRandom(2029);
    const cols = Math.max(6, Math.round(w / 160));
    const rows = Math.max(4, Math.round(h / 160));
    const cellW = w / cols;
    const cellH = h / rows;
    const list = [];

    for (let i = 0; i < cols * rows * 0.35; i++) {
      const gx = Math.floor(rnd() * cols);
      const gy = Math.floor(rnd() * rows);
      let x = gx * cellW + cellW * 0.5;
      let y = gy * cellH + cellH * 0.5;
      const pts = [[x, y]];
      const steps = 2 + Math.floor(rnd() * 3);
      for (let s = 0; s < steps; s++) {
        if (rnd() > 0.5) x += (rnd() > 0.5 ? 1 : -1) * cellW * (0.6 + rnd() * 0.8);
        else y += (rnd() > 0.5 ? 1 : -1) * cellH * (0.6 + rnd() * 0.8);
        pts.push([x, y]);
      }
      list.push({ pts, gold: rnd() > 0.45, pulse: rnd() < 0.14, phase: rnd() * 10, speed: 0.15 + rnd() * 0.2 });
    }
    paths = list;
  }

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth;
    h = innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    buildPaths();
  }
  resize();
  addEventListener('resize', resize);

  let mouseX = w / 2, mouseY = h / 2;
  let curX = mouseX, curY = mouseY;
  addEventListener('pointermove', (e) => { mouseX = e.clientX; mouseY = e.clientY; }, { passive: true });

  function drawPath(p, alpha, lineWidth) {
    ctx.strokeStyle = p.gold
      ? `rgba(217, 164, 65, ${alpha})`
      : `rgba(167, 139, 250, ${alpha})`;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p.pts[0][0], p.pts[0][1]);
    for (let i = 1; i < p.pts.length; i++) ctx.lineTo(p.pts[i][0], p.pts[i][1]);
    ctx.stroke();
  }

  const clock = { t: 0 };
  const SPOTLIGHT_R = 220;

  function frame() {
    requestAnimationFrame(frame);
    clock.t += 0.016 * (reducedMotion ? 0.2 : 1);

    // ease the glow toward the real cursor position
    curX += (mouseX - curX) * 0.08;
    curY += (mouseY - curY) * 0.08;

    ctx.clearRect(0, 0, w, h);

    // base traces, always faintly visible
    paths.forEach((p) => drawPath(p, 0.05, 1));

    // idle ambient pulses along a subset of traces, independent of the cursor
    paths.forEach((p) => {
      if (!p.pulse) return;
      const prog = (clock.t * p.speed + p.phase) % 1;
      const segCount = p.pts.length - 1;
      const segF = prog * segCount;
      const seg = Math.min(segCount - 1, Math.floor(segF));
      const localT = segF - seg;
      const [x1, y1] = p.pts[seg];
      const [x2, y2] = p.pts[seg + 1];
      const x = x1 + (x2 - x1) * localT;
      const y = y1 + (y2 - y1) * localT;
      ctx.fillStyle = p.gold ? 'rgba(217, 164, 65, 0.8)' : 'rgba(167, 139, 250, 0.8)';
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    });

    // cursor spotlight: redraw traces near the pointer at full brightness,
    // clipped to a soft-edged circle so it reads as a "probe" of light
    if (window.matchMedia('(hover: hover)').matches) {
      ctx.save();
      const grad = ctx.createRadialGradient(curX, curY, 0, curX, curY, SPOTLIGHT_R);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.7, 'rgba(255,255,255,0.6)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.beginPath();
      ctx.arc(curX, curY, SPOTLIGHT_R, 0, Math.PI * 2);
      ctx.clip();
      ctx.globalAlpha = 1;
      paths.forEach((p) => drawPath(p, 0.55, 1.4));
      // soft glow core
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = grad;
      ctx.globalAlpha = 0.06;
      ctx.fillRect(curX - SPOTLIGHT_R, curY - SPOTLIGHT_R, SPOTLIGHT_R * 2, SPOTLIGHT_R * 2);
      ctx.restore();
    }
  }
  frame();

  // fade the circuit field in as the hero's realistic PCB fades out
  function updateOpacity() {
    const p = Math.min(1, Math.max(0, scrollY / (innerHeight * 0.9)));
    canvas.style.opacity = String(p);
  }
  addEventListener('scroll', updateOpacity, { passive: true });
  updateOpacity();
})();
