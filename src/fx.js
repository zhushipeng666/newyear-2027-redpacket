/* =====================================================================
 * 《2027 · 不太正规的红包领取中心》高精视觉特效引擎 (window.FxEngine)
 * 参考开源项目：
 * - simeydotme/pokemon-cards-css: 全息箔片折射 + 指针/倾斜动态高光
 * - catdad/canvas-confetti: 物理彩带/纸屑抛射（空气阻力、翻滚、重力、摇摆）
 * - Windows 98 Starfield / Matrix Gold / CODE-128 风格确定性防伪条形码
 * ===================================================================== */

window.FxEngine = (function () {
  const handles = new Map();

  function stopHandle(key) {
    const h = handles.get(key);
    if (!h) return;
    if (h.raf) cancelAnimationFrame(h.raf);
    if (h.cleanup) h.cleanup();
    handles.delete(key);
  }

  function resizeCanvas(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || canvas.parentElement?.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || canvas.parentElement?.clientHeight || window.innerHeight;
    if (w > 0 && h > 0) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  /* 1. 飘金箔微尘（Check-in & 第一幕氛围背景） */
  function startAmbientGold(canvas, key = 'ambientGold') {
    stopHandle(key);
    if (!canvas) return () => {};
    let { ctx, w, h } = resizeCanvas(canvas);
    if (!ctx) return () => {};

    const count = 34;
    const motes = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 1.2 + Math.random() * 2.8,
      vy: -(12 + Math.random() * 24),
      vx: (Math.random() - 0.5) * 14,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.25 + Math.random() * 0.55,
      gold: Math.random() > 0.22,
    }));

    let last = performance.now();
    const state = { raf: 0, cleanup: null };

    const onResize = () => {
      ({ ctx, w, h } = resizeCanvas(canvas));
    };
    window.addEventListener('resize', onResize);
    state.cleanup = () => {
      window.removeEventListener('resize', onResize);
      if (ctx) ctx.clearRect(0, 0, w, h);
    };

    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      if (!document.hidden && canvas.offsetParent !== null) {
        ctx.clearRect(0, 0, w, h);
        for (const m of motes) {
          m.phase += dt * 1.8;
          m.x += (m.vx + Math.sin(m.phase) * 8) * dt;
          m.y += m.vy * dt;
          if (m.y < -12) {
            m.y = h + 10;
            m.x = Math.random() * w;
          }
          if (m.x < -12) m.x = w + 8;
          if (m.x > w + 12) m.x = -8;
          const a = m.alpha * (0.65 + Math.sin(m.phase * 1.6) * 0.35);
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
          ctx.fillStyle = m.gold
            ? `rgba(255, 226, 138, ${a.toFixed(3)})`
            : `rgba(255, 168, 178, ${(a * 0.7).toFixed(3)})`;
          ctx.fill();
        }
      }
      state.raf = requestAnimationFrame(tick);
    };

    handles.set(key, state);
    state.raf = requestAnimationFrame(tick);
    return () => stopHandle(key);
  }

  /* 2. 全息箔片交互（参考 simeydotme/pokemon-cards-css） */
  function bindHoloCard(cardEl) {
    if (!cardEl || cardEl.dataset.holoBound === '1') return;
    cardEl.dataset.holoBound = '1';

    const update = (clientX, clientY) => {
      const rect = cardEl.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const px = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
      const py = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));
      const rx = ((py - 50) / 50) * -10;
      const ry = ((px - 50) / 50) * 12;
      cardEl.style.setProperty('--mx', `${px.toFixed(1)}%`);
      cardEl.style.setProperty('--my', `${py.toFixed(1)}%`);
      cardEl.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
      cardEl.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
    };

    cardEl.addEventListener('pointermove', (e) => {
      update(e.clientX, e.clientY);
    });
    cardEl.addEventListener('pointerleave', () => {
      cardEl.style.setProperty('--mx', '50%');
      cardEl.style.setProperty('--my', '36%');
      cardEl.style.setProperty('--rx', '0deg');
      cardEl.style.setProperty('--ry', '0deg');
    });
  }

  /* 3. 物理彩带/纸屑抛射（参考 catdad/canvas-confetti） */
  function confettiBurst(canvas, opts = {}) {
    if (!canvas) return () => {};
    const key = opts.key || `confetti_${canvas.id || 'default'}`;
    stopHandle(key);
    let { ctx, w, h } = resizeCanvas(canvas);
    if (!ctx) return () => {};

    const colors = opts.colors || ['#ffd966', '#ff4f5e', '#fff3c4', '#ff9f43', '#4cd9a0', '#7fd8ff'];
    const count = opts.count || 76;
    const originX = (opts.originX ?? 0.5) * w;
    const originY = (opts.originY ?? 0.36) * h;
    const spread = opts.spread ?? Math.PI * 0.72;
    const maxLife = opts.durationMs || 2600;

    const pieces = Array.from({ length: count }, () => {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * spread;
      const speed = 260 + Math.random() * 420;
      const shape = Math.random() > 0.35 ? 'ribbon' : 'circle';
      return {
        x: originX + (Math.random() - 0.5) * 40,
        y: originY + (Math.random() - 0.5) * 20,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        w: shape === 'ribbon' ? 6 + Math.random() * 7 : 5 + Math.random() * 4,
        h: shape === 'ribbon' ? 10 + Math.random() * 9 : 5 + Math.random() * 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        tilt: Math.random() * Math.PI * 2,
        vtilt: (Math.random() - 0.5) * 14,
        wobble: Math.random() * Math.PI * 2,
        vwobble: 4 + Math.random() * 6,
        drag: 0.96 + Math.random() * 0.025,
        shape,
      };
    });

    const start = performance.now();
    let last = start;
    const state = { raf: 0, cleanup: () => { if (ctx) ctx.clearRect(0, 0, w, h); } };

    const tick = (now) => {
      const elapsed = now - start;
      const dt = Math.min(0.04, Math.max(0.001, (now - last) / 1000));
      last = now;
      ctx.clearRect(0, 0, w, h);

      const fade = elapsed > maxLife * 0.62 ? Math.max(0, 1 - (elapsed - maxLife * 0.62) / (maxLife * 0.38)) : 1;
      for (const p of pieces) {
        p.vx *= Math.pow(p.drag, dt * 60);
        p.vy = p.vy * Math.pow(p.drag, dt * 60) + 560 * dt;
        p.wobble += p.vwobble * dt;
        p.tilt += p.vtilt * dt;
        p.x += (p.vx + Math.sin(p.wobble) * 32) * dt;
        p.y += p.vy * dt;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.tilt);
        ctx.globalAlpha = fade;
        ctx.fillStyle = p.color;
        if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.w * 0.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.scale(1, Math.cos(p.wobble) * 0.85 + 0.15);
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        }
        ctx.restore();
      }

      if (elapsed < maxLife) {
        state.raf = requestAnimationFrame(tick);
      } else {
        stopHandle(key);
      }
    };

    handles.set(key, state);
    state.raf = requestAnimationFrame(tick);
    return () => stopHandle(key);
  }

  /* 4. 经典 Windows 98 3D 星空屏保 Canvas */
  function startWin98Starfield(canvas, key = 'win98Stars') {
    stopHandle(key);
    if (!canvas) return () => {};
    let { ctx, w, h } = resizeCanvas(canvas);
    if (!ctx) return () => {};

    const stars = Array.from({ length: 58 }, () => ({
      x: (Math.random() - 0.5) * 2,
      y: (Math.random() - 0.5) * 2,
      z: 0.1 + Math.random() * 0.9,
    }));

    let last = performance.now();
    const state = { raf: 0, cleanup: null };
    const onResize = () => { ({ ctx, w, h } = resizeCanvas(canvas)); };
    window.addEventListener('resize', onResize);
    state.cleanup = () => {
      window.removeEventListener('resize', onResize);
      if (ctx) ctx.clearRect(0, 0, w, h);
    };

    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      if (!document.hidden && canvas.offsetParent !== null) {
        ctx.clearRect(0, 0, w, h);
        const cx = w * 0.52;
        const cy = h * 0.42;
        for (const s of stars) {
          s.z -= dt * 0.19;
          if (s.z <= 0.04) {
            s.x = (Math.random() - 0.5) * 2;
            s.y = (Math.random() - 0.5) * 2;
            s.z = 1;
          }
          const sx = cx + (s.x / s.z) * (w * 0.45);
          const sy = cy + (s.y / s.z) * (h * 0.45);
          if (sx < 0 || sx > w || sy < 0 || sy > h) continue;
          const sz = Math.max(1, (1 - s.z) * 3.2);
          ctx.fillStyle = `rgba(218, 255, 250, ${(1 - s.z) * 0.65})`;
          ctx.fillRect(sx, sy, sz, sz);
        }
      }
      state.raf = requestAnimationFrame(tick);
    };

    handles.set(key, state);
    state.raf = requestAnimationFrame(tick);
    return () => stopHandle(key);
  }

  /* 5. 第四幕暗金黑客数据雨 */
  function startMatrixGold(canvas, key = 'matrixGold') {
    stopHandle(key);
    if (!canvas) return () => {};
    let { ctx, w, h } = resizeCanvas(canvas);
    if (!ctx) return () => {};

    const colW = 20;
    let cols = Math.max(8, Math.floor(w / colW));
    let drops = Array.from({ length: cols }, () => Math.random() * h);
    const glyphs = '0123456789ABCDEF¥$#';
    let last = performance.now();
    const state = { raf: 0, cleanup: null };

    const onResize = () => {
      ({ ctx, w, h } = resizeCanvas(canvas));
      cols = Math.max(8, Math.floor(w / colW));
      drops = Array.from({ length: cols }, () => Math.random() * h);
    };
    window.addEventListener('resize', onResize);
    state.cleanup = () => {
      window.removeEventListener('resize', onResize);
      if (ctx) ctx.clearRect(0, 0, w, h);
    };

    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      if (!document.hidden && canvas.offsetParent !== null) {
        ctx.fillStyle = 'rgba(11, 7, 8, 0.16)';
        ctx.fillRect(0, 0, w, h);
        ctx.font = 'bold 12px monospace';
        for (let i = 0; i < cols; i++) {
          const ch = glyphs[(Math.floor(now / 90) + i * 7) % glyphs.length];
          const x = i * colW + 4;
          const y = drops[i];
          ctx.fillStyle = i % 5 === 0 ? 'rgba(255, 224, 118, 0.36)' : 'rgba(90, 232, 148, 0.2)';
          ctx.fillText(ch, x, y);
          drops[i] += (48 + (i % 4) * 18) * dt;
          if (drops[i] > h + 24) drops[i] = -Math.random() * 140;
        }
      }
      state.raf = requestAnimationFrame(tick);
    };

    handles.set(key, state);
    state.raf = requestAnimationFrame(tick);
    return () => stopHandle(key);
  }

  /* 6. 确定性 CODE-128 风格防伪条形码（HTML SVG 与导出 PNG 双端一致） */
  function buildBarcodePattern(code) {
    const str = String(code || '#27-0000');
    const bars = [1, 1, 2, 1, 1, 2]; // start guard
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      for (let b = 0; b < 5; b++) {
        bars.push(((c >> b) & 1) ? 2 : 1);
      }
    }
    bars.push(2, 1, 1, 2, 1, 2); // end guard
    return bars;
  }

  function renderBarcodeSvg(code) {
    const bars = buildBarcodePattern(code);
    let x = 0;
    const rects = [];
    bars.forEach((w, idx) => {
      if (idx % 2 === 0) {
        rects.push(`<rect x="${x}" y="0" width="${w * 2}" height="38" fill="#241d18"/>`);
      }
      x += w * 2;
    });
    return `<svg viewBox="0 0 ${x} 38" width="100%" height="34" preserveAspectRatio="none" aria-hidden="true">${rects.join('')}</svg>`;
  }

  function drawBarcodeCanvas(ctx, code, x, y, width, height) {
    const bars = buildBarcodePattern(code);
    const totalUnits = bars.reduce((acc, v) => acc + v, 0);
    const unit = width / totalUnits;
    let cx = x;
    ctx.save();
    ctx.fillStyle = '#241d18';
    bars.forEach((v, idx) => {
      const bw = v * unit;
      if (idx % 2 === 0) {
        ctx.fillRect(cx, y, Math.max(1, bw), height);
      }
      cx += bw;
    });
    ctx.restore();
  }

  return {
    startAmbientGold,
    bindHoloCard,
    confettiBurst,
    startWin98Starfield,
    startMatrixGold,
    stop: stopHandle,
    stopAll() {
      Array.from(handles.keys()).forEach(stopHandle);
    },
    renderBarcodeSvg,
    drawBarcodeCanvas,
  };
})();
