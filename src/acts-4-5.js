/* 《2027 · 不太正规的红包领取中心》V4.2 · 金库失控与赔偿小票 */
window.Acts4to5 = (function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const { CONFIG, AudioEngine: audio, MoneyUtil: money, FxEngine } = window;
  const random = (min, max) => min + Math.random() * (max - min);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const hidden = (id, value) => $(id).classList.toggle('hidden', value);
  const TAU = Math.PI * 2;
  const sans = '"PingFang SC", "Microsoft YaHei", sans-serif';
  const sprites = {};

  function preload(key, src) {
    const img = new Image();
    if (/^https?:/i.test(src)) img.crossOrigin = 'anonymous';
    img.src = src;
    sprites[key] = img;
  }

  ['smug', 'beg', 'surrender', 'deadpan'].forEach((key) => {
    preload(key, CONFIG.bossAvatars[key]);
  });
  ['coin', 'bag', 'packet', 'diamond', 'crown', 'hourglass', 'bomb', 'sparkles'].forEach((key) => {
    preload(key, CONFIG.propIcons[key]);
  });

  // 一个阶段只拥有一组资源。切换子阶段也走相同的退出逻辑。
  function begin(sceneId, stageId) {
    window.App.showScene(sceneId);
    const scene = $(sceneId);
    if (stageId) {
      scene.querySelectorAll('.act4-subview').forEach((view) => {
        view.classList.toggle('active', view.id === stageId);
      });
    }
    const cleanup = [];
    const timers = new Set();
    let frameId = null;
    scene.addEventListener('sceneleave', () => {
      timers.forEach((id) => clearTimeout(id));
      if (frameId !== null) cancelAnimationFrame(frameId);
      cleanup.forEach((dispose) => dispose());
    }, { once: true });

    return {
      on(target, type, fn) {
        target.addEventListener(type, fn);
        cleanup.push(() => target.removeEventListener(type, fn));
      },
      after(ms, fn) {
        const id = setTimeout(() => {
          timers.delete(id);
          fn();
        }, ms);
        timers.add(id);
      },
      frame(fn) {
        frameId = requestAnimationFrame(fn);
      },
      disposeWith(fn) {
        cleanup.push(fn);
      },
    };
  }

  /* ---------- 第四幕：管理员权限 ---------- */
  function hackReaction(raw) {
    const trimmed = raw.replace(/\s+/g, '');
    const num = Number(trimmed);
    // 彩蛋优先，尤其是落在普通金额区间内的 52 和 131.4。
    if (num === 520 || num === 52 || trimmed === '52.0' || trimmed === '520.00') {
      return ['smug', '“试图用糖衣炮弹贿赂系统？……行吧，确实有点管用，但余额先拦一下。”'];
    }
    if (num === 666 || num === 888 || num === 888.88) {
      return ['sweat', '“好家伙，原来你还惦记着开场那个大的呢。”'];
    }
    if (num === 1314 || num === 131.4) {
      return ['beg', '“寓意很好，老板很受用——就是钱包听了有点腿软。”'];
    }
    if (!trimmed || Number.isNaN(num)) return ['sweat', '“手下留情啊，老板明天还要吃早饭……”'];
    if (num <= 0) return ['smug', '“倒贴给我？那我可就不客气了。”'];
    if (num <= 20) return ['smug', '“你是不是有点看不起老板的财力？”'];
    if (num <= 88) return ['smug', '“有点良心，但不多。”'];
    if (num <= 500) return ['sweat', '“老板后背开始冒汗了……”'];
    if (num <= 10000) return ['beg', '“老板正在紧急咨询花呗分期。”'];
    return ['deadpan', '“老板已连夜扛着火车跑路。”'];
  }

  function enterHackStage() {
    const stage = begin('scene-act4', 'act4-hack');
    window.App.playChapterCard({
      tag: '第四幕', title: '接管权限，洗劫金库', sub: '既然老板不仁，就别怪我自己改余额了！', durationMs: 2100,
    });
    stage.disposeWith(() => window.App.dismissChapterCurtain(false));
    const input = $('input-hack-amount');
    const confirm = $('btn-hack-confirm');
    const next = $('btn-hack-next');
    const firewall = $('hack-firewall-locks');
    let brokenCount = 0;
    const shell = document.querySelector('.hack-shell');
    input.value = '';
    input.readOnly = false;
    confirm.disabled = false;
    next.disabled = true;
    hidden('btn-hack-next', true);
    hidden('hack-chains', true);
    hidden('hack-alarm-banner', true);
    hidden('hack-firewall-locks', true);
    firewall.querySelectorAll('.fw-lock-btn').forEach((lock, idx) => {
      lock.classList.remove('broken');
      lock.disabled = false;
      lock.textContent = '🔒 锁 ' + (idx + 1);
      stage.on(lock, 'click', () => {
        if (!confirm.disabled || lock.disabled) return;
        lock.classList.add('broken');
        lock.disabled = true;
        lock.textContent = '💥 已破';
        brokenCount++;
        audio.playSmashHit(brokenCount * 3);
        window.haptic(30);
        if (brokenCount === 3) {
          next.disabled = true;
          stage.after(260, enterSlotStage);
        }
      });
    });
    shell.classList.remove('alarm');
    $('act4-hack').style.overflowY = 'auto';
    $('act4-hack').scrollTop = 0;
    // 面板背景不透明，滤色叠加只提亮字符，不遮住输入框。
    const matrix = $('hack-matrix-canvas');
    matrix.style.zIndex = '3';
    matrix.style.mixBlendMode = 'screen';
    stage.disposeWith(FxEngine.startMatrixGold(matrix, 'matrixGold'));

    function react() {
      const [mood, message] = hackReaction(input.value);
      $('hack-boss-img').src = window.getBossAvatarSrc(mood);
      $('hack-boss-bubble').textContent = message;
    }
    react();
    stage.on(input, 'input', react);
    $('hack-quick-chips').querySelectorAll('[data-hack-preset]').forEach((chip) => {
      stage.on(chip, 'click', () => {
        if (input.readOnly) return;
        input.value = chip.dataset.hackPreset;
        audio.playTap();
        react();
      });
    });
    stage.on(input, 'focus', () => {
      stage.after(260, () => {
        if (document.activeElement === input) {
          input.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        }
      });
    });
    stage.on(next, 'click', () => {
      if (!next.disabled) enterSlotStage();
    });
    stage.on(confirm, 'click', () => {
      if (confirm.disabled) return;
      window.gameState.hackInputAmount = input.value;
      input.blur();
      input.readOnly = true;
      confirm.disabled = true;
      shell.classList.add('alarm');
      $('hack-chains').style.animation = 'readyPop 220ms cubic-bezier(0.2, 0.9, 0.3, 1.35)';
      hidden('hack-chains', false);
      hidden('hack-alarm-banner', false);
      hidden('hack-firewall-locks', false);
      firewall.scrollIntoView({ block: 'nearest' });
      audio.playAlarmBuzzer();
      window.haptic([50, 40, 50]);
      $('hack-boss-img').src = window.getBossAvatarSrc('sweat');
      stage.after(1800, () => {
        if (brokenCount === 3) return;
        next.disabled = false;
        hidden('btn-hack-next', false);
        next.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
      stage.after(5500, () => {
        if (brokenCount < 3) enterSlotStage();
      });
    });
  }

  /* ---------- 五个滚轮共用一个结果，停止只控制揭晓时间 ---------- */
  function drawSlotCents(min, max) {
    const count = max - min + 1;
    if (!window.crypto || !window.crypto.getRandomValues) {
      return min + Math.floor(Math.random() * count);
    }
    // 拒绝不足一整组的尾数，避免取模偏差。
    if (!Number.isSafeInteger(count) || count < 1 || count > 0x100000000) {
      throw new RangeError('老虎机金额区间无效');
    }
    const limit = Math.floor(0x100000000 / count) * count;
    const sample = new Uint32Array(1);
    do {
      window.crypto.getRandomValues(sample);
    } while (sample[0] >= limit);
    return min + sample[0] % count;
  }

  function enterSlotStage() {
    const stage = begin('scene-act4', 'act4-slot');
    const budget = money.getBudgetCents();
    const cents = drawSlotCents(budget.slotMin, budget.slotMax);
    window.gameState.slotCents = cents;
    const digits = String(cents).padStart(5, '0');
    const reels = Array.from($('slot-reels').querySelectorAll('.reel'));
    const digitHeight = 58;
    const initial = '08888';
    const strips = reels.map((reel, i) => {
      reel.classList.remove('spinning', 'bounce');
      const strip = document.createElement('div');
      strip.className = 'reel-strip';
      strip.setAttribute('aria-hidden', 'true');
      // 第二组数字让 9 → 0 跨越接缝时窗口始终填满。
      for (let j = 0; j < 20; j++) {
        const span = document.createElement('span');
        span.textContent = String(j % 10);
        strip.appendChild(span);
      }
      reel.replaceChildren(strip);
      setPosition(strip, Number(initial[i]));
      return strip;
    });
    function setPosition(strip, position) {
      strip.style.transform = `translate3d(0, ${-position * digitHeight}px, 0)`;
    }
    const confetti = $('slot-confetti-canvas');
    confetti.style.zIndex = '501'; // 盖过假结局弹窗的模糊遮罩。
    const lever = $('slot-lever');
    const button = $('btn-slot-spin');
    const accept = $('btn-slot-accept-fake');
    const tray = $('slot-leak-coins');
    const machine = $('slot-machine');
    let phase = 'ready';
    let stopped = 0;
    let spinStart = 0;
    let nextTick = 0;
    lever.disabled = button.disabled = false;
    accept.disabled = false;
    accept.textContent = '好吧，收下这点底薪';
    lever.classList.remove('pulled');
    button.textContent = '拉下拉杆 / 点击开摇';
    machine.classList.remove('shake-lg');
    ['slot-fake-modal', 'slot-smoke', 'slot-leak-alert', 'slot-leak-boss'].forEach((id) => hidden(id, true));
    tray.textContent = '';
    stage.disposeWith(() => { tray.textContent = ''; });

    function dropCoin(clink) {
      const coin = new Image();
      coin.className = 'leak-coin';
      coin.alt = '';
      coin.src = CONFIG.propIcons.coin;
      coin.style.left = random(3, 86) + '%';
      coin.style.animationDuration = random(0.58, 0.9) + 's';
      tray.appendChild(coin);
      if (clink) audio.playCoinLeakClink();
    }

    function leak() {
      phase = 'leaking';
      hidden('slot-fake-modal', true);
      dropCoin(true);
      stage.after(700, () => {
        machine.classList.add('shake-lg');
        ['slot-smoke', 'slot-leak-alert', 'slot-leak-boss'].forEach((id) => hidden(id, false));
        audio.playAlarmBuzzer();
        dropCoin(true);
        for (let i = 1; i < 30; i++) {
          stage.after(i * 40, () => dropCoin(i % 3 === 0));
        }
      });
      stage.after(2800, enterGrabStage);
    }

    stage.on(accept, 'click', () => {
      if (phase !== 'fake') return;
      phase = 'accepted';
      accept.textContent = '等等…怎么响了？';
      accept.disabled = true;
      stage.after(600, leak);
    });

    function stopNext() {
      const i = stopped++;
      const last = stopped === reels.length;
      reels[i].classList.remove('spinning');
      setPosition(strips[i], Number(digits[i]));
      reels[i].classList.add('bounce');
      stage.after(250, () => reels[i].classList.remove('bounce'));
      audio.playSlotStop(last);
      if (!last) {
        stage.after(i === 3 ? 520 : 175, stopNext);
        return;
      }
      phase = 'fake';
      $('slot-fake-amount').textContent = money.formatYuan(cents);
      hidden('slot-fake-modal', false);
      stage.disposeWith(FxEngine.confettiBurst(confetti, { count: 80, originY: 0.42, durationMs: 2200 }));
      audio.playFanfare();
      stage.after(3600, () => {
        if (phase === 'fake') leak();
      });
    }

    function stop() {
      if (phase !== 'rolling') return;
      phase = 'stopping';
      button.disabled = true;
      lever.classList.remove('pulled');
      stopNext();
    }

    function roll(now) {
      if (stopped === reels.length) return;
      const elapsed = Math.max(0, now - spinStart) / 1000;
      for (let i = stopped; i < strips.length; i++) {
        setPosition(strips[i], (Number(initial[i]) + elapsed * (17 + i * 2.3)) % 10);
      }
      if (now >= nextTick) {
        audio.playSlotTick();
        nextTick = now + 65;
      }
      stage.frame(roll);
    }

    function spin() {
      if (phase !== 'ready') return;
      phase = 'rolling';
      lever.disabled = true;
      lever.classList.add('pulled');
      button.textContent = '停止';
      reels.forEach((reel) => reel.classList.add('spinning'));
      spinStart = performance.now();
      roll(spinStart);
      stage.after(1800, stop);
    }
    stage.on(lever, 'click', spin);
    stage.on(button, 'click', () => phase === 'ready' ? spin() : stop());
  }

  /* ---------- 画布统一使用 CSS 像素，适配横竖屏和桌面居中舞台 ---------- */
  function surface(stage, id) {
    const canvas = $(id);
    const ctx = canvas.getContext('2d');
    const view = { canvas, ctx, w: 0, h: 0, resize: null };
    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nw = canvas.clientWidth || window.innerWidth;
      const nh = canvas.clientHeight || window.innerHeight;
      if (nw <= 0 || nh <= 0) return;
      view.w = nw;
      view.h = nh;
      canvas.width = Math.round(view.w * dpr);
      canvas.height = Math.round(view.h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    view.resize = resize;
    resize();
    stage.on(window, 'resize', resize);
    if (window.visualViewport) stage.on(window.visualViewport, 'resize', resize);
    stage.disposeWith(() => { canvas.width = canvas.height = 1; });
    return view;
  }

  function circle(ctx, x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }

  function glow(ctx, x, y, r, color) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, 'transparent');
    circle(ctx, x, y, r, gradient);
  }

  function ready(img) {
    return img && img.complete && img.naturalWidth > 0;
  }

  function sprite(ctx, key, r) {
    const img = sprites[key];
    if (ready(img)) {
      ctx.drawImage(img, -r, -r, r * 2, r * 2);
    } else {
      circle(ctx, 0, 0, r * 0.86, '#ffea9b');
      circle(ctx, 0, 0, r * 0.72, key === 'bomb' ? '#403950' : '#eda52b');
    }
  }

  const ATTEMPT_CONFIGS = {
    1: {
      label: '标准难度', badgeClass: '', durationMs: 12000,
      feeAddCents: 0, cumulativeFeeCents: 0,
      readySub: '第 1 次机会：避开炸弹和红光，稳准点金币！',
      amounts: { coin: 20, bag: 50, packet: 100, diamond: 180 },
      weights: { diamond: 0.03, packet: 0.08, bag: 0.22, crown: 0.03, hourglass: 0.03 },
      gravity: 790, spawnMs: 165, doubleSpawnMs: 95,
      hitPad: 18, coinR: 25, otherR: 29,
      bombProb: 0.14, bombPenalty: 150,
      maxExtensions: 1, extMs: 1000, crownMs: 2400,
      sweeps: [6500], sweepMs: 2400, beamHalfW: 44, sweepPenalty: 150,
      bossInterval: [1800, 2600], bossHp: 3, aimMs: 1000, bossDropCoins: 3, doubleThresholdMs: 2500,
    },
    2: {
      label: '加压重抢', badgeClass: 'lv2', durationMs: 11500,
      feeAddCents: 250, cumulativeFeeCents: 250,
      readySub: '第 2 次机会（已扣 ¥2.50 手续费）：炸弹更密、双重红光警戒！',
      amounts: { coin: 20, bag: 55, packet: 110, diamond: 200 },
      weights: { diamond: 0.04, packet: 0.09, bag: 0.22, crown: 0.03, hourglass: 0.02 },
      gravity: 790, spawnMs: 165, doubleSpawnMs: 95,
      hitPad: 18, coinR: 25, otherR: 29,
      bombProb: 0.20, bombPenalty: 200,
      maxExtensions: 1, extMs: 800, crownMs: 2200,
      sweeps: [7800, 3600], sweepMs: 2200, beamHalfW: 46, sweepPenalty: 200,
      bossInterval: [1600, 2300], bossHp: 3, aimMs: 900, bossDropCoins: 4, doubleThresholdMs: 2400,
    },
    3: {
      label: '终极豪赌', badgeClass: 'lv3', durationMs: 11000,
      feeAddCents: 350, cumulativeFeeCents: 600,
      readySub: '最后 1 次机会（累计扣 ¥6.00）：高密地雷阵，全凭手稳！',
      amounts: { coin: 25, bag: 60, packet: 120, diamond: 220 },
      weights: { diamond: 0.05, packet: 0.11, bag: 0.22, crown: 0.03, hourglass: 0 },
      gravity: 790, spawnMs: 165, doubleSpawnMs: 95,
      hitPad: 18, coinR: 25, otherR: 29,
      bombProb: 0.26, bombPenalty: 250,
      maxExtensions: 0, extMs: 0, crownMs: 2000,
      sweeps: [7500, 3200], sweepMs: 2000, beamHalfW: 48, sweepPenalty: 250,
      bossInterval: [1400, 2000], bossHp: 4, aimMs: 850, bossDropCoins: 4, doubleThresholdMs: 2200,
    },
  };
  const taunts = [
    '别打了别打了，给你还不行吗！',
    '我明天早饭钱都快被你打出来了！',
    '怎么连掉地上的硬币都不放过啊！',
  ];

  function chooseItem(ratio, extensions, cfg) {
    let n = Math.random() - cfg.bombProb;
    if (n < 0) return 'smoke';
    const w = cfg.weights;
    if (extensions < cfg.maxExtensions && w.hourglass > 0) {
      if (n < w.hourglass) return 'hourglass';
      n -= w.hourglass;
    }
    if (n < w.crown) return 'crown';
    n -= w.crown;
    if (ratio < 0.95) {
      const scale = ratio < 0.72 ? 1 : 0.45;
      const d = w.diamond * scale;
      const p = w.packet * scale;
      const b = w.bag * scale;
      if (n < d) return 'diamond';
      if (n < d + p) return 'packet';
      if (n < d + p + b) return 'bag';
    }
    return 'coin';
  }

  function enterGrabStage(attempt = 1, carry = null) {
    const safeAttempt = clamp(Math.floor(Number(attempt) || 1), 1, 3);
    const cfg = ATTEMPT_CONFIGS[safeAttempt];
    const stage = begin('scene-act4', 'act4-grab');
    const view = surface(stage, 'grab-canvas');
    const { ctx, canvas } = view;
    canvas.style.pointerEvents = 'auto';
    canvas.style.touchAction = 'none';
    const preventGrabTouch = (e) => { e.preventDefault(); };
    canvas.addEventListener('touchstart', preventGrabTouch, { passive: false });
    stage.disposeWith(() => canvas.removeEventListener('touchstart', preventGrabTouch));
    const gs = window.gameState;
    const budget = money.getBudgetCents();
    const grabCap = budget.grabCap;
    const baseCaughtCount = carry && typeof carry.baseCaughtCount === 'number' ? carry.baseCaughtCount : (gs.caughtCount || 0);
    Object.assign(gs, {
      grabCents: 0, compCents: budget.comp, bossHitCount: 0, bossKnockoutCount: 0, luckPoints: 0,
      bombHitCount: 0, caughtCount: baseCaughtCount, grabAttempts: safeAttempt, retryPenaltyCents: cfg.cumulativeFeeCents,
    });
    let roundEnded = false;
    hidden('grab-settle-modal', true);
    const attemptBadge = $('grab-attempt-badge');
    attemptBadge.textContent = `第 ${safeAttempt}/3 次 · ${cfg.label}`;
    attemptBadge.className = 'grab-badge attempt';
    if (cfg.badgeClass) attemptBadge.classList.add(cfg.badgeClass);
    $('grab-ready-sub').textContent = cfg.readySub;
    const timer = $('grab-timer');
    const banner = $('grab-banner');
    const grab = $('act4-grab');
    const comboBadge = $('grab-combo-badge');
    const comboWindow = 1350;
    let comboCount = 0;
    let lastPickupTs = -Infinity;
    let freezeUntil = 0;
    hidden('grab-combo-badge', true);
    grab.classList.remove('double-mode');
    hidden('grab-double-badge', true);
    hidden('grab-cap-badge', true);
    hidden('grab-banner', true);
    $('grab-boss-hits').textContent = '暴打老板 0 次';
    const hud = grab.querySelector('.grab-hud');
    // 连击、双倍、封顶同时出现时徽章可能换行，让横幅跟在最后一行下方。
    Object.assign(banner.style, { position: 'relative', inset: 'auto', margin: '7px 16px 0' });
    const badges = grab.querySelector('.grab-badges');
    hud.style.pointerEvents = badges.style.pointerEvents = 'none';

    let safeTopY = 0;
    function getSafeTopY() {
      const canvasRect = canvas.getBoundingClientRect();
      const bottom = Math.max(hud.getBoundingClientRect().bottom, badges.getBoundingClientRect().bottom,
        banner.classList.contains('hidden') ? canvasRect.top : banner.getBoundingClientRect().bottom);
      return clamp(bottom - canvasRect.top, 64, Math.min(220, view.h * 0.34));
    }

    function itemTopY(r) {
      return Math.min(view.h - r, safeTopY + r);
    }

    const items = [];
    const effects = [];
    let boss = null;
    let doubleMode = false;
    let crownUntil = 0;
    let bannerUntil = 0;
    const capMessage = '金库已被搬空！老板宣布破产！剩余金币已自动兑换为 2027 年度好运值。';
    const sweepMessage = '⚠️ 警报：红外探照灯扫过！避开红光区域！';
    const { sweepMs, beamHalfW } = cfg;
    let sweepIdx = 0;
    let sweepUntil = 0;
    let beamX = 0;
    let flashUntil = 0;
    let flashColor;
    let extensions = 0;
    const reelMs = 240;
    let previous, nextSpawn, nextBoss;
    let deadline = 0;
    const ratio = () => grabCap > 0 ? gs.grabCents / grabCap : 1;

    function updateTotal() {
      $('grab-total').textContent = money.formatYuan(Math.max(0, gs.slotCents + gs.grabCents + gs.compCents - gs.retryPenaltyCents));
    }

    function announce(text, now, duration = 1750) {
      if (now < sweepUntil) return;
      banner.textContent = text;
      hidden('grab-banner', false);
      bannerUntil = now + duration;
    }

    function showCap(now) {
      hidden('grab-cap-badge', false);
      announce(capMessage, now);
    }

    function startSweep(now, remainingMs) {
      if (sweepIdx < cfg.sweeps.length && remainingMs <= cfg.sweeps[sweepIdx] && now >= sweepUntil) {
        sweepIdx++;
        announce(sweepMessage, now, sweepMs);
        sweepUntil = now + sweepMs;
        audio.playSpotlightAlarm();
      }
    }

    function drawSweep(now) {
      if (now >= sweepUntil) return;
      // 判定沿用画面上最后一帧的光束中心，避免低帧率时点到看不见的红光。
      const progress = 1 - (sweepUntil - now) / sweepMs;
      beamX = view.w * (1 - Math.abs(2 * progress - 1));
      const left = beamX - beamHalfW;
      const width = beamHalfW * 2;
      const light = ctx.createLinearGradient(left, 0, left + width, 0);
      light.addColorStop(0, 'rgba(255,0,45,0.52)');
      light.addColorStop(0.5, 'rgba(255,20,65,0.24)');
      light.addColorStop(1, 'rgba(255,0,45,0.52)');
      ctx.save();
      ctx.fillStyle = light;
      ctx.fillRect(left, 0, width, view.h);
      ctx.fillStyle = '#ff536b';
      ctx.shadowColor = '#ff0033';
      ctx.shadowBlur = 9;
      ctx.fillRect(left, 0, 2, view.h);
      ctx.fillRect(left + width - 2, 0, 2, view.h);
      ctx.restore();
    }

    function checkDouble(now) {
      if (doubleMode || (gs.bossKnockoutCount < 3 && deadline - now > cfg.doubleThresholdMs)) return;
      doubleMode = true;
      grab.classList.add('double-mode');
      hidden('grab-double-badge', false);
      announce('“行行行别打了！最后总闸给你拉满——全场双倍！”', now);
      audio.playDoubleMode();
    }

    function launch(kind, x, y, vx, vy) {
      const r = kind === 'coin' ? cfg.coinR : cfg.otherR;
      items.push({
        kind, x, y: clamp(y, itemTopY(r), view.h - r), vx, vy, r,
        angle: random(-0.3, 0.3), spin: random(-1.8, 1.8),
      });
    }

    function floatText(text, x, y, now, color = '#ffeb88', size = 19, type = 'text') {
      effects.push({ type, text, x, y, color, size, start: now, duration: 920 });
    }

    function burst(x, y, now, impact) {
      if (impact) {
        freezeUntil = now + 30;
        effects.push({ type: 'ring', x, y, start: now, duration: 30 });
      }
      const count = impact ? pick([4, 5, 6]) : 3;
      const rotation = random(0, TAU);
      for (let i = 0; i < count; i++) {
        const angle = rotation + TAU * i / count;
        const distance = impact ? random(48, 89) : random(25, 44);
        effects.push({
          type: 'spark', x, y, dx: Math.cos(angle) * distance, dy: Math.sin(angle) * distance,
          size: impact ? 14 : 8, start: now, duration: random(220, 340),
        });
      }
    }

    function pickupCombo(now) {
      comboCount = now - lastPickupTs <= comboWindow ? comboCount + 1 : 1;
      lastPickupTs = now;
      audio.playCoinChime(comboCount);
      hidden('grab-combo-badge', comboCount < 2);
      if (comboCount < 2) return;
      comboBadge.textContent = `COMBO x${comboCount}!`;
      comboBadge.style.animation = 'none';
      void comboBadge.offsetWidth;
      comboBadge.style.animation = '';
    }

    function deduct(amount, now, color) {
      const lost = Math.min(gs.grabCents, amount);
      gs.grabCents -= lost;
      comboCount = 0;
      lastPickupTs = -Infinity;
      hidden('grab-combo-badge', true);
      if (gs.grabCents < grabCap) {
        hidden('grab-cap-badge', true);
        if (banner.textContent === capMessage) hidden('grab-banner', true);
      }
      flashColor = color;
      flashUntil = now + 150;
      updateTotal();
      return lost;
    }

    function collect(item, now, tapX = item.x, tapY = item.y) {
      if (boss && boss.target === item) boss.target = null;
      const { x, y, kind } = item;
      if (kind === 'smoke') {
        const lost = deduct(cfg.bombPenalty, now, '#ff002b');
        gs.bombHitCount++;
        audio.playBombBoom();
        window.haptic([60, 40, 80]);
        // 特效按逆序绘制，让扣款提示浮在烟雾上方。
        floatText(lost ? '-' + money.formatYuan(lost) + ' 炸弹!' : '轰! 差点扣钱!', x, y, now, '#ff4255', 20, 'danger');
        effects.push({ type: 'smoke', x, y, start: now, duration: 1200 });
        return;
      }
      if (now < sweepUntil && Math.abs(tapX - beamX) <= beamHalfW) {
        const lost = deduct(cfg.sweepPenalty, now, '#fff');
        gs.caughtCount++;
        audio.playCameraShutter();
        floatText(lost ? '被发现了! -' + money.formatYuan(lost) : '被红光扫到了!', tapX, tapY, now, '#ff4255', 20, 'danger');
        return;
      }
      pickupCombo(now);
      burst(x, y, now, false);
      if (kind === 'crown') {
        crownUntil = now + cfg.crownMs;
        floatText(`皇冠双倍 ${cfg.crownMs / 1000} 秒！`, x, y, now);
      } else if (kind === 'hourglass') {
        if (extensions < cfg.maxExtensions) {
          extensions++;
          deadline += cfg.extMs;
          floatText(`+${cfg.extMs / 1000} 秒`, x, y, now, '#a6ffed');
        } else {
          floatText('时间加满啦！', x, y, now);
        }
      } else if (gs.grabCents >= grabCap) {
        gs.luckPoints++;
        floatText('+1 好运值', x, y, now, '#ffdbf5');
      } else {
        const delta = cfg.amounts[kind] * (doubleMode || now < crownUntil ? 2 : 1);
        const added = Math.min(delta, grabCap - gs.grabCents);
        gs.grabCents += added;
        floatText('+' + money.formatYuan(added), x, y, now);
        updateTotal();
        if (gs.grabCents === grabCap) showCap(now);
      }
    }

    function bossTopY() {
      // 从头像上缘留出探头动画和金线提示的位置。
      return Math.min(view.h - 39, safeTopY + 26 + 39);
    }

    function peek(now) {
      const side = pick(['left', 'right', 'top']);
      const top = bossTopY();
      const x = side === 'top' ? view.w * pick([0.21, 0.79]) : side === 'left' ? 40 : view.w - 40;
      const y = side === 'top' ? top : random(top, Math.max(top, view.h - 92));
      boss = {
        side, x, y, targetX: x, targetY: y, r: 39, hp: cfg.bossHp, start: now, knocked: false,
        target: null, pullAt: 0, retreatAt: 1280,
      };
      nextBoss = now + random(...cfg.bossInterval);
    }

    function slap(now, tapX, tapY) {
      const { x, y } = boss;
      boss.hp--;
      gs.bossHitCount++;
      $('grab-boss-hits').textContent = '暴打老板 ' + gs.bossHitCount + ' 次';
      audio.playBossSlap();
      window.haptic(25);
      burst(tapX, tapY, now, true);
      floatText(pick(taunts), x, y - 22 - (cfg.bossHp - boss.hp) * 16, now, '#fff6db', 14);
      if (boss.hp > 0) return;
      gs.bossKnockoutCount++;
      if (now < sweepUntil) {
        sweepUntil = bannerUntil = 0;
        hidden('grab-banner', true);
      }
      boss.knocked = true;
      boss.target = null;
      boss.start = now;
      const direction = x < view.w / 2 ? 1 : -1;
      for (let i = 0; i < cfg.bossDropCoins; i++) {
        launch('coin', x, y, direction * (55 + i * 69), random(-310, -125));
      }
      checkDouble(now);
    }

    stage.on(canvas, 'pointerdown', (event) => {
      event.preventDefault();
      const now = performance.now();
      if (roundEnded || now >= deadline) return;
      checkDouble(now);
      const rect = canvas.getBoundingClientRect();
      const x = (event.clientX - rect.left) * view.w / rect.width;
      const y = (event.clientY - rect.top) * view.h / rect.height;
      const distance = (obj) => Math.hypot(obj.x - x, obj.y - y);
      if (boss && !boss.knocked && distance(boss) <= boss.r + cfg.hitPad) {
        slap(now, x, y);
        return;
      }
      // 重叠时优先点中离指尖最近的一个，一次触碰只结算一次。
      let index = -1;
      let nearest = Infinity;
      items.forEach((item, i) => {
        const d = distance(item);
        if (d <= item.r + cfg.hitPad && d < nearest) {
          nearest = d;
          index = i;
        }
      });
      if (index !== -1) collect(items.splice(index, 1)[0], now, x, y);
    });

    function findTarget() {
      let target = null;
      let nearest = Infinity;
      for (const item of items) {
        if (item.kind !== 'coin' && item.kind !== 'bag' && item.kind !== 'packet') continue;
        if (item.y < itemTopY(item.r) || item.y > view.h - item.r || item.x < 0 || item.x > view.w) continue;
        const d = (item.x - boss.x) ** 2 + (item.y - boss.y) ** 2;
        if (d > 90 ** 2 && d < nearest) {
          target = item;
          nearest = d;
        }
      }
      return target;
    }

    function drawTether(now, target) {
      ctx.save();
      ctx.strokeStyle = '#ffdf69';
      ctx.globalAlpha = 0.74 + 0.24 * Math.sin(now / 85);
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 5]);
      ctx.lineDashOffset = now / 28;
      ctx.beginPath();
      ctx.moveTo(boss.x, boss.y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '900 13px ' + sans;
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#49101b';
      ctx.lineWidth = 4;
      ctx.fillStyle = '#ffe789';
      const x = clamp(boss.x, 36, view.w - 36);
      ctx.strokeText('想偷回去!', x, boss.y - 45);
      ctx.fillText('想偷回去!', x, boss.y - 45);
      ctx.restore();
    }

    function drawSpeedlines(now) {
      const cx = view.w / 2;
      const cy = view.h / 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = '#ffdf74';
      for (let i = 0; i < 64; i++) {
        const angle = i * TAU / 64 + now * 0.00032;
        const dx = Math.cos(angle);
        const dy = Math.sin(angle);
        // 求射线与矩形边缘的交点，横竖屏都保留清晰的中央游戏区。
        const edge = Math.min(cx / Math.abs(dx), cy / Math.abs(dy));
        const tip = edge * (0.75 + 0.12 * Math.sin(i * 13 + now / 120));
        const width = 1.4 + i % 4;
        ctx.globalAlpha = 0.12 + (i % 5) * 0.046;
        ctx.beginPath();
        ctx.moveTo(dx * tip, dy * tip);
        ctx.lineTo(dx * (edge + 5) - dy * width, dy * (edge + 5) + dx * width);
        ctx.lineTo(dx * (edge + 5) + dy * width, dy * (edge + 5) - dx * width);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawBoss(now) {
      const age = now - boss.start;
      if (age >= (boss.knocked ? 480 : boss.retreatAt + 180)) {
        boss = null;
        return;
      }
      const direction = boss.targetX < view.w / 2 ? -1 : 1;
      const slide = boss.knocked ? age / 480 : Math.max(0, 1 - age / 180, (age - boss.retreatAt) / 180);
      const vertical = boss.side === 'top';
      // 移动过程中的触碰也按实际绘制位置判定。
      boss.x = boss.targetX + (vertical ? 0 : direction * 92 * slide);
      boss.y = boss.targetY - (vertical ? 26 * slide : 0);
      // 每次探头只锁定一次。被抢先捡走后不把倒计时转移到另一枚金币。
      if (!boss.knocked && !boss.pullAt && age >= 180 && age < 700) {
        const target = findTarget();
        if (target) {
          boss.target = target;
          boss.fromX = target.x;
          boss.fromY = target.y;
          boss.pullAt = age + cfg.aimMs;
          boss.retreatAt = boss.pullAt + reelMs;
        }
      }
      if (boss.target) drawTether(now, boss.target);
      ctx.save();
      ctx.translate(boss.x, boss.y);
      if (vertical) ctx.globalAlpha = 1 - slide;
      ctx.rotate(boss.knocked ? direction * slide * TAU : Math.sin(age / 135) * 0.09);
      glow(ctx, 0, 0, 61, '#ffd658');
      circle(ctx, 0, 0, boss.r, '#ffda73');
      circle(ctx, 0, 0, boss.r - 3, '#62152a');
      sprite(ctx, boss.knocked ? 'surrender' : boss.hp < cfg.bossHp ? 'beg' : 'smug', 33);
      for (let i = 0; i < cfg.bossHp; i++) {
        const angle = (i / (cfg.bossHp - 1) - 0.5) * 1.12;
        const x = Math.sin(angle) * (boss.r - 6);
        const y = Math.cos(angle) * (boss.r - 6);
        circle(ctx, x, y, 5, '#4b101b');
        circle(ctx, x, y, 3.6, i < boss.hp ? '#ffdf72' : '#987674');
      }
      ctx.restore();
    }

    function drawBomb(item, now) {
      const { x, y, r } = item;
      const pulse = (1 + Math.sin(now / 90)) / 2;
      ctx.save();
      glow(ctx, x, y, r * 1.8, '#ff0036');
      ctx.beginPath();
      ctx.arc(x, y, r + 2 + 4 * pulse, 0, TAU);
      ctx.strokeStyle = '#ff1747';
      ctx.lineWidth = 3 + 2 * pulse;
      ctx.stroke();
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(item.angle);
      sprite(ctx, 'bomb', r);
      ctx.restore();
      const label = '别点! -' + money.formatYuan(cfg.bombPenalty);
      ctx.font = '900 14px ' + sans;
      ctx.textAlign = 'center';
      ctx.lineJoin = 'round';
      const pad = ctx.measureText(label).width / 2 + 5;
      const tx = clamp(x, pad, view.w - pad);
      const ty = Math.min(view.h - 6, y - r - 12 < safeTopY + 18 ? y + r + 24 : y - r - 12);
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#96001e';
      ctx.strokeText(label, tx, ty);
      ctx.fillStyle = '#fff';
      ctx.fillText(label, tx, ty);
      ctx.restore();
    }

    function drawEffects(now) {
      if (now < flashUntil) {
        ctx.save();
        ctx.globalAlpha = 0.48 * (flashUntil - now) / 150;
        ctx.fillStyle = flashColor;
        ctx.fillRect(0, 0, view.w, view.h);
        ctx.restore();
      }
      for (let i = effects.length - 1; i >= 0; i--) {
        const e = effects[i];
        const p = clamp((now - e.start) / e.duration, 0, 1);
        if (p === 1) {
          effects.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.min(1, (1 - p) * 2);
        if (e.type === 'spark') {
          const travel = 1 - (1 - p) ** 3;
          ctx.translate(e.x + e.dx * travel, e.y + e.dy * travel);
          ctx.rotate(2 * p);
          if (ready(sprites.sparkles)) {
            sprite(ctx, 'sparkles', e.size);
          } else {
            ctx.fillStyle = '#fff1a3';
            ctx.fillRect(-5, -1, 10, 2);
            ctx.fillRect(-1, -5, 2, 10);
          }
        } else if (e.type === 'ring') {
          glow(ctx, e.x, e.y, 74, '#fffbd1');
          ctx.strokeStyle = '#fff5b0';
          ctx.lineWidth = 6 - 3 * p;
          ctx.beginPath();
          ctx.arc(e.x, e.y, 22 + 30 * p, 0, TAU);
          ctx.stroke();
        } else if (e.type === 'smoke') {
          for (let j = 0; j < 6; j++) {
            const a = j * TAU / 6;
            glow(ctx, e.x + Math.cos(a) * 38, e.y + Math.sin(a) * 31 - p * 50,
              72 + 58 * p, 'rgba(18,14,24,0.94)');
          }
        } else {
          ctx.font = '900 ' + e.size + 'px ' + sans;
          ctx.textAlign = 'center';
          ctx.lineJoin = 'round';
          const bubble = e.type === 'bubble';
          const pad = Math.min(view.w / 2, ctx.measureText(e.text).width / 2 + (bubble ? 16 : 7));
          const x = clamp(e.x, pad, view.w - pad);
          const danger = e.type === 'danger';
          const y = Math.min(view.h - 8, Math.max(safeTopY + e.size + 5, Math.min(e.y, view.h - 46) - 58 * p));
          if (bubble) {
            ctx.lineCap = 'round';
            ctx.lineWidth = 30;
            ctx.strokeStyle = '#ffe789';
            ctx.beginPath();
            ctx.moveTo(x - pad + 16, y - 6);
            ctx.lineTo(x + pad - 16, y - 6);
            ctx.stroke();
          } else {
            ctx.lineWidth = 4;
            ctx.strokeStyle = danger ? '#fff' : '#521023';
            ctx.strokeText(e.text, x, y, view.w - 12);
          }
          ctx.fillStyle = e.color;
          ctx.fillText(e.text, x, y, view.w - 12);
        }
        ctx.restore();
      }
    }

    const accept = $('btn-grab-settle-accept');
    const retry = $('btn-grab-settle-retry');
    function showSettleModal() {
      const amount = money.formatYuan(gs.grabCents);
      const mood = gs.grabCents >= 2200 ? 'surrender' : gs.grabCents >= 1000 ? 'sweat' : 'smug';
      $('grab-settle-tag').textContent = `第 ${safeAttempt} / 3 次抢救结束 · ${cfg.label}`;
      $('grab-settle-boss-img').src = window.getBossAvatarSrc(mood);
      const lines = safeAttempt === 3
        ? ['“三次都抢完啦？还好，明天的早饭钱保住了！”', '“手速还行！还好我提前把第四次机会删了。”', '“最后一把还抢这么多！我这就去卖打印机还债……”']
        : ['“手滑了？就抢了这点儿，要不要再赌一把？”', '“手速还行，离 ¥30 还差得远呢~”', '“卧槽真能抢啊！见好就收吧求你了！”'];
      $('grab-settle-bubble').textContent = lines[gs.grabCents < 800 ? 0 : gs.grabCents < 1800 ? 1 : 2];
      $('grab-settle-grab').textContent = amount;
      hidden('grab-settle-fee-row', cfg.cumulativeFeeCents <= 0);
      $('grab-settle-fee').textContent = '-' + money.formatYuan(cfg.cumulativeFeeCents);
      const rawTotal = Math.max(0, gs.slotCents + gs.grabCents + gs.compCents - cfg.cumulativeFeeCents);
      const maxCapCents = budget.slotMax + budget.grabCap + budget.comp;
      const luckyTotal = money.toLuckyTotalCents(rawTotal, maxCapCents);
      const luckyAdjust = Math.max(0, luckyTotal - rawTotal);
      hidden('grab-settle-lucky-row', luckyAdjust <= 0);
      $('grab-settle-lucky').textContent = '+' + money.formatYuan(luckyAdjust);
      $('grab-settle-total').textContent = money.formatYuan(luckyTotal);
      const warning = $('grab-retry-warning');
      hidden('btn-grab-settle-retry', safeAttempt === 3);
      if (safeAttempt < 3) {
        const nextCfg = ATTEMPT_CONFIGS[safeAttempt + 1];
        const fee = money.formatYuan(nextCfg.feeAddCents);
        retry.textContent = safeAttempt === 1
          ? `不服！交 ${fee} 手续费再来 (剩 2 次)`
          : `终极豪赌！再交 ${fee} (最后 1 次)`;
        warning.textContent = `⚠️ 警告：重开会清空本轮已抢的 ${amount}，再加扣 ${fee} 手续费（累计 -${money.formatYuan(nextCfg.cumulativeFeeCents)}），且难度升级为【${nextCfg.label}】！`;
        accept.textContent = '见好就收，打印赔偿小票';
      } else {
        warning.textContent = '3 次机会已全部用完，本次抢救结果将永久锁单，不许再赖账啦！';
        accept.textContent = '认账锁单，打印强制赔偿小票';
      }
      hidden('grab-settle-modal', false);
    }

    stage.on(accept, 'click', () => {
      if (!roundEnded) return;
      hidden('grab-settle-modal', true);
      finishRound(gs);
    });
    stage.on(retry, 'click', () => {
      if (!roundEnded || safeAttempt >= 3) return;
      hidden('grab-settle-modal', true);
      enterGrabStage(safeAttempt + 1, { baseCaughtCount });
    });

    function tick() {
      // 倒计时按真实经过时间结算，只有物理积分限制步长。
      const now = performance.now();
      // 打击停顿只冻结滚动物体和老板，倒计时、连击窗口和特效继续走时。
      const paused = Math.max(0, Math.min(now, freezeUntil) - Math.max(previous, freezeUntil - 30));
      if (boss) boss.start += paused;
      const dt = clamp((now - previous - paused) / 1000, 0, 0.05);
      previous = now;
      const remainingMs = Math.max(0, deadline - now);
      timer.textContent = (Math.ceil(remainingMs / 10) / 100).toFixed(2) + 's';
      if (remainingMs === 0) {
        roundEnded = true;
        ctx.clearRect(0, 0, view.w, view.h);
        hidden('grab-banner', true);
        hidden('grab-ready-overlay', true);
        canvas.style.pointerEvents = 'none';
        showSettleModal();
        return;
      }
      checkDouble(now);
      if (comboCount && now - lastPickupTs > comboWindow) {
        comboCount = 0;
        hidden('grab-combo-badge', true);
      }
      if (bannerUntil && now >= bannerUntil) {
        hidden('grab-banner', true);
        bannerUntil = 0;
      }
      const { w, h } = view;
      if (canvas.clientWidth > 0 && canvas.clientHeight > 0 &&
          (canvas.clientWidth !== w || canvas.clientHeight !== h)) {
        view.resize();
      }
      startSweep(now, remainingMs);
      safeTopY = getSafeTopY();
      if (boss) {
        boss.targetY = boss.side === 'top' ? bossTopY() : clamp(boss.targetY, bossTopY(), h - boss.r);
      }
      ctx.clearRect(0, 0, view.w, view.h);
      if (doubleMode) drawSpeedlines(now);
      if (now >= nextSpawn) {
        const spawnKind = chooseItem(ratio(), extensions, cfg);
        const spawnR = spawnKind === 'coin' ? cfg.coinR : cfg.otherR;
        const spawnX = clamp(view.w * random(0.28, 0.72), spawnR + 14, view.w - spawnR - 14);
        const spawnY = Math.min(view.h - spawnR - 10, safeTopY + 56);
        launch(spawnKind, spawnX, spawnY, random(-0.34, 0.34) * view.w, random(-155, -55));
        nextSpawn = now + (doubleMode ? cfg.doubleSpawnMs : cfg.spawnMs);
      }
      for (let i = items.length - 1; i >= 0; i--) {
        const item = items[i];
        if (boss && item === boss.target) {
          // 金线先悬住目标，再加速收回。只移除场上的道具，不走玩家结算。
          const p = clamp((now - boss.start - boss.pullAt) / reelMs, 0, 1);
          item.x = boss.fromX + (boss.targetX - boss.fromX) * p * p;
          item.y = boss.fromY + (boss.targetY - boss.fromY) * p * p;
          if (p === 1) {
            items.splice(i, 1);
            boss.target = null;
            floatText('嘿嘿归我了！', item.x, item.y - 55, now, '#521023', 16, 'bubble');
            audio.playTauntPop();
            continue;
          }
        } else {
          item.vy += cfg.gravity * dt;
          item.x += item.vx * dt;
          item.y += item.vy * dt;
        }
        // 上抛、牵引或横幅换行都不能把道具藏到 HUD 后面。
        item.y = Math.max(item.y, itemTopY(item.r));
        item.angle += item.spin * dt;
        if (item.y > h + item.r) {
          if (boss && boss.target === item) boss.target = null;
          items.splice(i, 1);
          continue;
        }
        if (item.x < item.r || item.x > w - item.r) {
          item.vx *= -0.68;
          item.x = clamp(item.x, item.r, w - item.r);
        }
        if (item.kind === 'smoke') continue;
        ctx.save();
        ctx.translate(item.x, item.y);
        ctx.rotate(item.angle);
        glow(ctx, 0, 0, item.r * 1.65, 'rgba(255,203,62,0.56)');
        sprite(ctx, item.kind, item.r);
        ctx.restore();
      }
      drawSweep(now);
      for (const item of items) {
        if (item.kind === 'smoke') drawBomb(item, now);
      }
      if (!boss && now >= nextBoss) peek(now);
      if (boss) drawBoss(now);
      drawEffects(now);
      stage.frame(tick);
    }

    updateTotal();
    timer.textContent = (cfg.durationMs / 1000).toFixed(2) + 's';
    const readyText = $('grab-ready-text');
    readyText.textContent = '3';
    hidden('grab-ready-overlay', false);
    ['2', '1', '开抢！'].forEach((label, i) => {
      stage.after(350 * (i + 1), () => {
        readyText.textContent = label;
        readyText.style.animation = 'none';
        void readyText.offsetWidth;
        readyText.style.animation = '';
      });
    });
    stage.after(1400, () => {
      hidden('grab-ready-overlay', true);
      previous = performance.now();
      deadline = previous + cfg.durationMs;
      nextSpawn = previous;
      nextBoss = previous + random(...cfg.bossInterval);
      if (!grabCap) showCap(previous);
      tick();
    });
  }

  function finishRound(gs) {
    const penalty = Math.max(0, gs.retryPenaltyCents || 0);
    const budget = money.getBudgetCents();
    const rawTotal = Math.max(0, gs.slotCents + gs.grabCents + gs.compCents - penalty);
    const maxCapCents = budget.slotMax + budget.grabCap + budget.comp;
    const luckyTotal = money.toLuckyTotalCents(rawTotal, maxCapCents);
    gs.luckyAdjustCents = Math.max(0, luckyTotal - rawTotal);
    gs.totalCents = luckyTotal;
    gs.receiptCode = window.computeAntiTamperCode(gs.totalCents, gs.herName, CONFIG.myName, CONFIG.secretSalt);
    const date = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    gs.timestamp = [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-')
      + ' ' + [date.getHours(), date.getMinutes(), date.getSeconds()].map(pad).join(':');
    const receipt = {
      ...gs, filesOpened: gs.filesOpened.slice(), myName: CONFIG.myName, closingPS: CONFIG.closingPS,
      isReplayMode: Boolean(gs.isReplayMode),
      grabAttempts: gs.grabAttempts || 1, retryPenaltyCents: penalty,
      luckyAdjustCents: gs.luckyAdjustCents,
      bombHitCount: gs.bombHitCount ?? 0, caughtCount: gs.caughtCount ?? 0, bsodDodged: gs.bsodDodged ?? false,
    };
    if (!gs.isReplayMode) window.Store.saveLockedReceipt(receipt);
    enterAct5(receipt, { animatePrint: true, isRevisit: false });
  }

  /* ---------- 第五幕：小票与夜空 ---------- */
  function fireworks(stage) {
    const view = surface(stage, 'fireworks-canvas');
    const { ctx } = view;
    const rockets = [];
    const sparks = [];
    const colors = ['#ff4263', '#ffdf98', '#83ffdc'];
    let next = 0;
    let last = performance.now();
    let volley = 0;

    function launchVolley(now, w, h) {
      const count = volley % 3 === 2 ? 3 : 2;
      for (let i = 0; i < count; i++) {
        const left = (volley + i) % 2 === 0;
        const inset = w * random(0.05, 0.15);
        rockets.push({
          x: left ? inset : w - inset, drift: (left ? -1 : 1) * w * 0.08,
          y: h * (i === 2 ? random(0.35, 0.55) : random(0.07, 0.32)),
          start: now + i * 280, duration: random(760, 1020), color: colors[(volley + i) % 3],
        });
      }
      volley++;
      next = now + random(1850, 2550);
    }

    function ring(x, y, color, count, speed, crackle = false) {
      const rotation = random(0, TAU);
      for (let i = 0; i < count; i++) {
        const angle = rotation + TAU * i / count;
        const v = speed * random(0.92, 1.08);
        sparks.push({
          x, y, color, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v,
          life: crackle ? random(0.18, 0.39) : random(1, 1.55),
          phase: random(0, TAU), crackle, split: !crackle && i % 8 === 0,
        });
      }
    }

    function drawRockets(now, h) {
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        const p = (now - r.start) / r.duration;
        if (p < 0) continue;
        if (p >= 1) {
          rockets.splice(i, 1);
          const speed = clamp(view.w * 0.42, 115, 205);
          ring(r.x, r.y, r.color, 42, speed);
          ring(r.x, r.y, '#ffefbd', 24, speed * 0.56);
          glow(ctx, r.x, r.y, 45, '#fff6ce');
          continue;
        }
        // 抛物线升空，沿同一轨迹回采拖尾。
        for (let j = 12; j >= 0; j--) {
          const t = p - j * 0.012;
          if (t < 0) continue;
          const x = r.x - r.drift * (1 - t);
          const y = r.y + (h - r.y) * (1 - t) ** 2;
          ctx.globalAlpha = (1 - j / 13) ** 2;
          if (!j) glow(ctx, x, y, 11, '#ffc057');
          circle(ctx, x, y, 2.2 - j * 0.12, j ? '#ffbe54' : '#fffbe3');
        }
        ctx.globalAlpha = 1;
      }
    }

    function draw(now) {
      const dt = clamp((now - last) / 1000, 0, 0.05);
      last = now;
      const { w, h } = view;
      ctx.clearRect(0, 0, w, h);
      if (now >= next) launchVolley(now, w, h);
      ctx.globalCompositeOperation = 'lighter';
      drawRockets(now, h);
      const drag = Math.exp(-1.32 * dt);
      ctx.lineCap = 'round';
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life -= dt;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        s.vx *= drag;
        s.vy = s.vy * drag + 64 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if (s.split && s.life < 0.48) {
          s.split = false;
          ring(s.x, s.y, '#fff4c7', 5, 38, true);
        }
        const twinkle = 0.75 + 0.25 * Math.sin(now * 0.026 + s.phase);
        ctx.globalAlpha = Math.min(1, s.life * 2.8) * twinkle;
        ctx.lineWidth = s.crackle ? 1 : 1.8;
        ctx.strokeStyle = s.color;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x - s.vx * 0.045, s.y - s.vy * 0.045);
        ctx.stroke();
        if (twinkle > 0.88) {
          ctx.fillStyle = '#fffbe6';
          ctx.fillRect(s.x - 2, s.y - 0.5, 4, 1);
          ctx.fillRect(s.x - 0.5, s.y - 2, 1, 4);
        }
      }
      ctx.globalAlpha = 1;
      stage.frame(draw);
    }
    stage.frame(draw);
  }

  function statsText(receipt) {
    const branch = receipt.isHonestBranch
      ? '0 次违规（罕见老实人）'
      : '违规翻牌 ' + (receipt.violationCount || 0) + ' 次';
    const cap = receipt.grabCents >= money.getBudgetCents().grabCap ? '成功搬空金库' : '满载而归';
    const parts = [
      '本次战绩：' + branch, '查获黑幕 1 次', '拆毁机器 1 台',
      '暴打老板 ' + (receipt.bossHitCount || 0) + ' 次', cap,
    ];
    if (receipt.luckPoints > 0) parts.push('额外好运值 +' + receipt.luckPoints);
    if (receipt.bsodDodged) parts.push('蓝屏骗过老板');
    if (receipt.bombHitCount > 0) parts.push('踩雷 ' + receipt.bombHitCount + ' 次');
    if (receipt.caughtCount > 0) parts.push('被抓包 ' + receipt.caughtCount + ' 次');
    if ((receipt.grabAttempts || 1) > 1) {
      parts.push(`不服重抢 ${receipt.grabAttempts} 次（自担手续费 ${money.formatYuan(receipt.retryPenaltyCents || 0)}）`);
    }
    return parts.join(' · ');
  }

  // 屏幕和导出使用同一组已格式化的字段，重访时不读取二刷战绩。
  function receiptFields(receipt) {
    const penaltyCents = Math.max(0, receipt.retryPenaltyCents || 0);
    const luckyCents = Math.max(0, receipt.luckyAdjustCents || 0);
    return {
      isReplay: Boolean(receipt.isReplayMode),
      her: receipt.herName || CONFIG.defaultHerName,
      boss: receipt.myName || CONFIG.myName,
      slot: money.formatYuan(receipt.slotCents),
      grab: money.formatYuan(receipt.grabCents),
      comp: money.formatYuan(receipt.compCents),
      penaltyCents,
      penalty: '-' + money.formatYuan(penaltyCents),
      luckyCents,
      lucky: '+' + money.formatYuan(luckyCents),
      total: money.formatYuan(receipt.totalCents),
      code: receipt.receiptCode,
      ps: receipt.closingPS ?? CONFIG.closingPS,
      time: receipt.timestamp,
      stats: statsText(receipt),
    };
  }

  function renderReceipt(fields, avatar) {
    const canvas = document.createElement('canvas');
    canvas.width = 750;
    canvas.height = 1240;
    const ctx = canvas.getContext('2d');
    const ink = '#2d201a';
    const muted = '#735e50';
    const red = '#a31328';
    const mono = 'Consolas, "Courier New", monospace';
    const frame = ctx.createLinearGradient(0, 0, 750, canvas.height);
    frame.addColorStop(0, '#192e54');
    frame.addColorStop(1, '#070e21');
    ctx.fillStyle = frame;
    ctx.fillRect(0, 0, 750, canvas.height);
    ctx.strokeStyle = '#967a4a';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(16, 16, 718, canvas.height - 32);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.55)';
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 8;
    const paper = '#fff8ea';
    ctx.fillStyle = paper;
    ctx.beginPath();
    ctx.moveTo(39, 38);
    for (let x = 39; x < 711; x += 24) {
      ctx.lineTo(x + 12, 49);
      ctx.lineTo(x + 24, 38);
    }
    ctx.lineTo(711, 1202);
    for (let x = 711; x > 39; x -= 24) {
      ctx.lineTo(x - 12, 1191);
      ctx.lineTo(x - 24, 1202);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = 'rgba(157,99,46,0.095)';
    for (let i = 0; i < 4500; i++) {
      ctx.fillRect(random(40, 709), random(49, 1189), random(0.5, 1.8), random(0.5, 1.3));
    }

    function text(value, x, y, size, color = ink, weight = 500, align = 'left', width = 598, font = sans) {
      ctx.fillStyle = color;
      ctx.font = weight + ' ' + size + 'px ' + font;
      ctx.textAlign = align;
      ctx.fillText(value, x, y, width);
    }

    function rule(y) {
      ctx.save();
      ctx.strokeStyle = '#ad9982';
      ctx.lineWidth = 2;
      ctx.setLineDash([9, 7]);
      ctx.beginPath();
      ctx.moveTo(76, y);
      ctx.lineTo(674, y);
      ctx.stroke();
      ctx.restore();
    }

    function wrap(value, x, y, width, size, lineHeight, maxLines, separator = '') {
      const parts = separator ? value.split(separator) : Array.from(String(value));
      let lines;
      do {
        ctx.font = '500 ' + size + 'px ' + sans;
        lines = [''];
        for (const part of parts) {
          const line = lines[lines.length - 1];
          const candidate = line ? line + separator + part : part;
          if (part === '\n' || ctx.measureText(candidate).width > width) {
            lines.push(part === '\n' ? '' : part);
          } else {
            lines[lines.length - 1] = candidate;
          }
        }
        if (lines.length <= maxLines || size <= 16) break;
        size--;
      } while (true);
      if (lines.length > maxLines) {
        lines.length = maxLines;
        lines[maxLines - 1] += '…';
      }
      const top = y + (maxLines - lines.length) * lineHeight / 2;
      lines.forEach((line, i) => text(line, x, top + i * lineHeight, size, ink, 500, 'left', width));
    }

    text('2027 年度黑心老板 · 强制赔偿清单', 375, fields.isReplay ? 98 : 116, 36, ink, 900, 'center');
    if (fields.isReplay) {
      ctx.fillStyle = red;
      ctx.beginPath();
      ctx.arc(165, 132, 21, Math.PI / 2, Math.PI * 1.5);
      ctx.arc(585, 132, 21, -Math.PI / 2, Math.PI / 2);
      ctx.closePath();
      ctx.fill();
      text('【娱乐二刷 · 不作为实际赔付凭证】', 375, 140, 24, '#fff', 900, 'center', 424);
    }
    const partiesY = fields.isReplay ? 188 : 177;
    text('受害人：' + fields.her, 76, partiesY, 23, muted, 600, 'left', 354);
    text('责任人：' + fields.boss, 674, partiesY, 23, muted, 600, 'right', 225);
    rule(207);
    text('赔偿明细项目', 76, 250, 22, muted, 700);
    text('核定金额', 674, 250, 22, muted, 700, 'right');
    const rows = [
      { label: '金库老虎机保底金额', amount: fields.slot, color: ink, font: mono },
      { label: '金库失控期间抢救资金', amount: fields.grab, color: ink, font: mono },
      { label: '老板作弊精神损失赔偿', amount: fields.comp, color: ink, font: mono },
    ];
    if (fields.penaltyCents > 0) rows.push({ label: '不服重开惩罚手续费', amount: fields.penalty, color: red, font: mono });
    if (fields.luckyCents > 0) rows.push({ label: '老板强行凑吉利尾数', amount: fields.lucky, color: '#b45309', font: mono });
    rows.push({ label: '老板上诉与反悔申请', amount: '驳回', color: red, font: sans });
    const layout = rows.length === 6
      ? { startY: 288, step: 37, labelSize: 22, amtSize: 24 }
      : rows.length === 5
        ? { startY: 296, step: 43, labelSize: 24, amtSize: 26 }
        : { startY: 303, step: 51, labelSize: 25, amtSize: 27 };
    rows.forEach((row, i) => {
      const y = layout.startY + i * layout.step;
      text(row.label, 76, y, layout.labelSize);
      text(row.amount, 674, y, layout.amtSize, row.color, 800, 'right', 225, row.font);
    });
    rule(490);
    text('最终应赔付总额', 76, 559, 30, red, 900);
    text(fields.total, 674, 562, 58, red, 900, 'right', 345, mono);
    ctx.fillStyle = '#f2e8d5';
    ctx.fillRect(76, 598, 598, 136);
    wrap(fields.stats, 94, 629, 562, 21, 29, 4, ' · ');
    ctx.save();
    ctx.fillStyle = '#fff0ec';
    ctx.fillRect(76, 759, 598, 142);
    ctx.strokeStyle = red;
    ctx.lineWidth = 2;
    ctx.setLineDash([9, 6]);
    ctx.strokeRect(76, 759, 598, 142);
    ctx.restore();
    text('凭据防伪暗码', 110, 805, 24, red, 700);
    text(fields.code, 640, 809, 38, red, 900, 'right', 318, mono);
    FxEngine.drawBarcodeCanvas(ctx, fields.code, 110, 828, 530, 52);

    const hasAvatar = ready(avatar);
    if (hasAvatar) ctx.drawImage(avatar, 74, 964, 90, 90);
    wrap(fields.ps, hasAvatar ? 175 : 76, 963, hasAvatar ? 290 : 389, 22, 33, 5);

    // 印章独占右侧 200px，环形文字与中心判词分开排印。
    const stampInk = '#bc1827';
    ctx.save();
    ctx.translate(577, 1021);
    ctx.rotate(-0.22);
    ctx.strokeStyle = stampInk;
    ctx.globalAlpha = 0.91;
    [94, 63].forEach((r, i) => {
      ctx.lineWidth = i ? 2.5 : 6;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TAU);
      ctx.stroke();
    });
    const legend = '2027 强制执行专用章';
    ctx.textBaseline = 'middle';
    Array.from(legend).forEach((char, i) => {
      ctx.save();
      ctx.rotate((i / (legend.length - 1) - 0.5) * 3.04);
      text(char, 0, -78, 18, stampInk, 900, 'center');
      ctx.restore();
    });
    text('老板已', 0, -16, 24, stampInk, 900, 'center');
    text('无力回天', 0, 15, 24, stampInk, 900, 'center');
    for (let i = -1; i <= 1; i++) {
      ctx.save();
      ctx.rotate(i * 0.48);
      text('★', 0, 78, i ? 14 : 22, stampInk, 900, 'center');
      ctx.restore();
    }
    // 局部露出纸色，保留防伪条纹和附言的完整性。
    ctx.globalAlpha = 0.84;
    for (let i = 0; i < 850; i++) {
      const a = random(0, TAU);
      const r = 97 * Math.sqrt(Math.random());
      circle(ctx, Math.cos(a) * r, Math.sin(a) * r, random(0.35, 1.15), paper);
    }
    ctx.restore();
    rule(1140);
    text(fields.time, 674, 1176, 22, muted, 500, 'right', 550, mono);
    if (fields.isReplay) {
      ctx.save();
      ctx.translate(375, 555);
      ctx.rotate(-Math.PI / 6);
      ctx.globalAlpha = 0.32;
      ctx.strokeStyle = stampInk;
      ctx.lineWidth = 6;
      ctx.strokeRect(-324, -54, 648, 108);
      ctx.textBaseline = 'middle';
      text('娱乐二刷 · 不可兑现', 0, 0, 68, stampInk, 900, 'center', 608);
      ctx.restore();
    }
    return canvas.toDataURL('image/png');
  }

  function bindReceiptActions(stage, fields) {
    const image = $('receipt-export-img');
    image.style.webkitTouchCallout = 'default';
    image.style.webkitUserSelect = 'auto';
    hidden('receipt-img-modal', true);
    stage.disposeWith(() => image.removeAttribute('src'));
    stage.on($('btn-save-receipt'), 'click', () => {
      try {
        // file:// 或跨域头像可能污染画布，重新绘制无头像版本仍能保存。
        try {
          image.src = renderReceipt(fields, sprites.deadpan);
        } catch (error) {
          if (error.name !== 'SecurityError') throw error;
          image.src = renderReceipt(fields, null);
        }
        hidden('receipt-img-modal', false);
      } catch (_) {
        window.showToast('图片生成失败，请直接截屏保存小票。');
      }
    });
    stage.on($('btn-close-img-modal'), 'click', () => hidden('receipt-img-modal', true));

    const extra = $('btn-extra-comp');
    const message = $('extra-comp-msg');
    const lines = ['？', '差不多得了啊，金库地板都被你撬走了。', '老板已尝试将您拉黑……'];
    let clicks = 0;
    extra.disabled = false;
    message.textContent = '';
    message.setAttribute('aria-live', 'polite');
    hidden('extra-comp-msg', true);
    stage.on(extra, 'click', () => {
      if (extra.disabled) return;
      hidden('extra-comp-msg', false);
      message.textContent = lines[clicks++];
      message.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      if (clicks !== 3) return;
      extra.disabled = true;
      stage.after(2000, () => {
        message.textContent = '拉黑失败：算了，毕竟这破网页也就只给你一个人写过。';
        audio.playCoinChime();
        extra.disabled = false;
        clicks = 0;
        message.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    });
    stage.on($('btn-replay-fun'), 'click', () => {
      window.gameState = window.createFreshGameState(true);
      window.gameState.herName = window.Store.loadNickname() || fields.her;
      hidden('replay-banner', false);
      window.Acts1to3.enterAct1();
    });
  }

  function enterAct5(receipt, options = {}) {
    const fields = receiptFields(receipt);
    window.gameState.isReplayMode = fields.isReplay;
    const stage = begin('scene-act5');
    ['her', 'boss', 'slot', 'grab', 'comp', 'penalty', 'lucky', 'total', 'code', 'ps', 'time', 'stats'].forEach((key) => {
      $('rcp-' + key).textContent = fields[key];
    });
    hidden('rcp-penalty-row', fields.penaltyCents <= 0);
    hidden('rcp-lucky-row', fields.luckyCents <= 0);
    hidden('receipt-replay-watermark', !fields.isReplay);
    $('receipt-replay-watermark').setAttribute('aria-hidden', String(!fields.isReplay));
    $('rcp-barcode').innerHTML = FxEngine.renderBarcodeSvg(receipt.receiptCode);
    hidden('locked-revisit-banner', options.isRevisit !== true);
    const scroll = document.querySelector('.act5-scroll');
    // 防止小屏 flex 布局把打印纸压扁并裁掉下半张。
    Array.from(scroll.children).forEach((el) => { el.style.flexShrink = '0'; });
    function updatePrinterInset() {
      if (fields.isReplay) {
        const bottom = $('replay-banner').getBoundingClientRect().bottom - scroll.getBoundingClientRect().top;
        scroll.style.paddingTop = 'max(calc(56px + env(safe-area-inset-top)), ' + Math.ceil(bottom + 12) + 'px)';
      } else {
        scroll.style.paddingTop = options.isRevisit ? 'calc(56px + env(safe-area-inset-top))' : '';
      }
    }
    updatePrinterInset();
    if (fields.isReplay) stage.on(window, 'resize', updatePrinterInset);
    scroll.scrollTop = 0;
    const paper = $('receipt-paper');
    paper.classList.toggle('is-replay', fields.isReplay);
    const stamp = $('receipt-stamp');
    // 以头像栏定位印章，附言换行或屏幕旋转时也不会遮住防伪码。
    const corner = paper.querySelector('.receipt-boss-corner');
    Object.assign(corner.style, {
      position: 'relative', minHeight: '94px', alignItems: 'center', paddingRight: '88px',
    });
    corner.appendChild(stamp);
    stamp.style.bottom = '3px';
    stamp.style.right = '0';
    paper.classList.remove('printed', 'instant');
    paper.style.transitionDuration = '';
    stamp.classList.remove('hidden', 'slammed');
    stamp.style.transition = 'none';
    void paper.offsetWidth;

    function startPrintSequence() {
      const printMs = 2200;
      stamp.style.transition = '';
      paper.style.transitionDuration = printMs + 'ms';
      paper.classList.add('printed');
      audio.playPrinterBuzz(printMs);
      stage.disposeWith(() => audio.stopPrinterBuzz());
      fireworks(stage);
      stage.after(printMs, () => {
        stamp.classList.add('slammed');
        stage.disposeWith(FxEngine.confettiBurst($('act5-confetti-canvas'), {
          count: 95, originY: 0.32, durationMs: 2800,
        }));
        audio.playStampSlam();
        window.haptic([40, 25, 50]);
      });
    }

    if (options.animatePrint && !options.isRevisit) {
      window.App.playChapterCard({
        tag: '终幕', title: '老板破产，强制执行', sub: '正在打印 2027 年度胜诉赔偿清单……',
        durationMs: 1400, onDone: startPrintSequence,
      });
      stage.disposeWith(() => window.App.dismissChapterCurtain(false));
    } else {
      paper.classList.add('instant');
      stamp.classList.add('slammed');
      fireworks(stage);
    }
    bindReceiptActions(stage, fields);
  }

  return { enterHackStage, enterAct5 };
})();
