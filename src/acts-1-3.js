/* =====================================================================
 * 《2027 · 不太正规的红包领取中心》开场登记 + 第一幕 + 第二幕 + 第三幕
 * ===================================================================== */

window.Acts1to3 = (function () {
  const ENVELOPE_DEFS = [
    { id: 0, display: '¥0.01', jackpot: false, tag: '好运' },
    { id: 1, display: '¥0.52', jackpot: false, tag: '心意' },
    { id: 2, display: '¥888.88', jackpot: true, tag: '头奖' },
    { id: 3, display: '¥1.00', jackpot: false, tag: '开门' },
    { id: 4, display: '¥2.33', jackpot: false, tag: '彩头' },
  ];

  const ABSURDLE_DROPS = [
    {
      amount: '¥0.01',
      mood: 'smug',
      bubble: '“手气也是实力的一部分，认了吧。”',
      sub: '恭喜抽中',
    },
    {
      amount: '¥0.52',
      mood: 'sweat',
      bubble: '“行吧算你眼疾手快……反应还挺灵的嘛。”',
      sub: '追到了！',
    },
    {
      amount: '¥1.00',
      mood: 'sweat',
      bubble: '“嘶……手劲还真不小，连我封条都能撕开，有点本事啊。”',
      sub: '撕封条强开',
    },
    {
      amount: '¥2.33',
      mood: 'beg',
      bubble: '“服了服了，既机灵又有耐心——好吧，最后一个大的留给你，这次真不逗你了！”',
      sub: '压轴留给你',
    },
  ];

  const SMASH_TOTAL = 12;
  const SMASH_STAGES = [
    { max: 2, mood: 'sweat', line: '“喂喂喂，有话好好说！”' },
    { max: 4, mood: 'sweat', line: '“别真砸啊！裂了你赔啊？”' },
    { max: 6, mood: 'sweat', line: '“这机器我熬夜搓的，很贵的！”' },
    { max: 9, mood: 'beg', line: '“别砸了别砸了，我退你两毛钱行不行？”' },
    { max: 11, mood: 'beg', line: '“等等等等，机器后面藏的东西不能看——！”' },
    { max: 12, mood: 'deadpan', line: '（玻璃彻底碎裂……）' },
  ];

  let phase = 'showcase'; // showcase | shuffling | picking | holding | done
  let slots = [0, 1, 2, 3, 4]; // cardId -> slotIndex
  let openedIds = new Set();
  let openCount = 0;
  let pickStartTs = 0;
  let flipCooldownUntil = 0;
  let dodgeCount = 0;
  let fleeingCardId = null;
  let fleePos = null;
  let sealState = 'none'; // none | sealed | ripped
  let sealedCardId = null;
  let act1RoundToken = 0;
  let act1Timers = new Set();
  let idleTimer = null;
  let idleTimer2 = null;
  let holdRaf = null;
  let holdStartTs = 0;
  let holdingActive = false;
  let holdPointerId = null;
  let holdBlurHandler = null;
  let holdTouchPrevent = null;
  let holdTargetCardId = null;
  let cctvTimers = [];
  let cctvFrameTimer = null;
  let cctvPlaybackSpeed = 1;
  let cctvNudgeTimer = null;
  let smashCount = 0;
  let smashDone = false;
  let bribeShown = false;
  let smashPaused = false;
  let smashRoundToken = 0;
  let smashShatterRaf = null;
  let smashShatterTimer = null;
  let win98ClockTimer = null;
  let emergencyTimer = null;
  let emergencyTickTimer = null;
  let bsodTimer = null;
  let emergencyTriggered = false;
  let listenersBound = false;
  const COMIC_WORDS = ['砰！', '哐当！', '咔嚓！', 'DUANG！', '咣！', '裂了！'];

  function scheduleAct1(ms, fn) {
    const token = act1RoundToken;
    const id = setTimeout(() => {
      act1Timers.delete(id);
      if (token !== act1RoundToken) return;
      fn();
    }, ms);
    act1Timers.add(id);
    return id;
  }

  function clearAct1Timers() {
    act1RoundToken += 1;
    act1Timers.forEach((id) => clearTimeout(id));
    act1Timers.clear();
    clearIdleDanmaku();
    if (holdRaf) {
      cancelAnimationFrame(holdRaf);
      holdRaf = null;
    }
    holdingActive = false;
    holdPointerId = null;
    if (holdBlurHandler) {
      window.removeEventListener('blur', holdBlurHandler);
      holdBlurHandler = null;
    }
    const target = $('hold-target');
    if (target) {
      target.classList.remove('holding');
      target.style.pointerEvents = '';
      target.onpointerdown = null;
      target.onpointerup = null;
      target.onpointercancel = null;
      target.onlostpointercapture = null;
      if (holdTouchPrevent) {
        target.removeEventListener('touchstart', holdTouchPrevent);
        holdTouchPrevent = null;
      }
    }
  }

  const $ = (id) => document.getElementById(id);

  function hydrateBossAvatars() {
    document.querySelectorAll('img[data-mood]').forEach((img) => {
      const mood = img.getAttribute('data-mood') || 'smug';
      img.src = window.getBossAvatarSrc(mood);
    });
  }

  function setAct1Boss(mood, text) {
    const img = $('act1-boss-img');
    const wrap = $('act1-boss-wrap');
    const bubble = $('act1-boss-bubble');
    if (img) img.src = window.getBossAvatarSrc(mood);
    if (bubble) bubble.textContent = text;
    if (wrap) {
      wrap.classList.remove('pop');
      void wrap.offsetWidth;
      wrap.classList.add('pop');
    }
  }

  function triggerShake(el, level = 'sm') {
    if (!el) return;
    const cls = `shake-${level}`;
    el.classList.remove('shake-sm', 'shake-md', 'shake-lg');
    void el.offsetWidth;
    el.classList.add(cls);
  }

  /* 5 槽位居中排布：上排 3 个，下排 2 个，兼顾高度与宽度适配 */
  function getSlotCoords(stageW, stageH) {
    const maxWByWidth = stageW * 0.27;
    const maxWByHeight = (stageH - 34) / (2 * 1.48);
    const cardW = Math.min(102, Math.max(66, Math.min(maxWByWidth, maxWByHeight)));
    const cardH = cardW * 1.48;
    const gapX = Math.max(10, (stageW - cardW * 3) / 4);
    const rowGap = Math.min(22, Math.max(10, stageH - cardH * 2 - 12));
    const totalTwoRowH = cardH * 2 + rowGap;
    const topY = Math.max(4, (stageH - totalTwoRowH) / 2);
    const botY = topY + cardH + rowGap;

    const topRowX = [
      gapX,
      gapX * 2 + cardW,
      gapX * 3 + cardW * 2,
    ];
    const botGap = Math.max(16, (stageW - cardW * 2) / 3);
    const botRowX = [
      botGap,
      botGap * 2 + cardW,
    ];

    // 将 id=2 (¥888.88) 放在上排正中（slot 1）最显眼
    return {
      cardW,
      cardH,
      positions: [
        { x: topRowX[0], y: topY }, // slot 0: 左上
        { x: topRowX[1], y: topY }, // slot 1: 中上 (¥888.88 默认位置)
        { x: topRowX[2], y: topY }, // slot 2: 右上
        { x: botRowX[0], y: botY }, // slot 3: 左下
        { x: botRowX[1], y: botY }, // slot 4: 右下
      ],
    };
  }

  function updateEscapeDust(stage, pos, cardW, cardH, label) {
    let dust = $('env-escape-dust');
    if (!pos) {
      if (dust) dust.remove();
      return;
    }
    if (!dust) {
      dust = document.createElement('div');
      dust.id = 'env-escape-dust';
      dust.className = 'env-escape-dust';
      dust.setAttribute('aria-hidden', 'true');
      dust.innerHTML = '<span></span>';
      stage.appendChild(dust);
    }
    dust.style.width = `${cardW}px`;
    dust.style.height = `${cardH}px`;
    dust.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
    const span = dust.querySelector('span');
    if (span && label) span.textContent = label;
  }

  function layoutEnvelopes() {
    const stage = $('envelope-stage');
    if (!stage) return;
    const w = stage.clientWidth || 340;
    const h = stage.clientHeight || 340;
    const { cardW, cardH, positions } = getSlotCoords(w, h);

    if (fleeingCardId !== null && fleePos) {
      const homePos = positions[slots[fleeingCardId]];
      updateEscapeDust(stage, homePos, cardW, cardH);
    } else {
      updateEscapeDust(stage, null);
    }

    ENVELOPE_DEFS.forEach((def) => {
      const card = stage.querySelector(`.envelope-card[data-id="${def.id}"]`);
      if (!card) return;
      card.style.width = `${cardW}px`;
      card.style.height = `${cardH}px`;
      if (card.classList.contains('center-highlight')) {
        // CSS scale() 以元素中心为原点，平移应使用未缩放宽高
        const cx = (w - cardW) / 2;
        const cy = (h - cardH) / 2;
        card.style.transform = `translate3d(${cx}px, ${cy}px, 0) scale(1.24)`;
        return;
      }
      if (fleeingCardId === def.id && fleePos) {
        const fx = Math.max(4, Math.min(w - cardW - 4, fleePos.rx * w - cardW / 2));
        const fy = Math.max(2, Math.min(h - cardH - 2, fleePos.ry * h - cardH / 2));
        card.style.transform = `translate3d(${fx}px, ${fy}px, 0) rotate(${fleePos.rot}deg)`;
        return;
      }
      const pos = positions[slots[def.id]];
      card.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
    });
  }

  function renderEnvelopes() {
    const stage = $('envelope-stage');
    if (!stage) return;
    stage.innerHTML = '';

    ENVELOPE_DEFS.forEach((def) => {
      const card = document.createElement('div');
      card.className = 'envelope-card';
      card.dataset.id = String(def.id);
      card.innerHTML = `
        <div class="envelope-inner">
          <div class="envelope-face envelope-front ${def.jackpot ? 'jackpot' : ''}">
            <span class="env-tag">${def.tag}</span>
            <strong class="env-amount">${def.display}</strong>
            <span class="env-sub">${def.jackpot ? '限量大奖' : '元旦彩头'}</span>
          </div>
          <div class="envelope-face envelope-back">
            <img src="./assets/red_packet_cover.webp" alt="2027 红包" draggable="false" />
            <span class="env-flee-tag" aria-hidden="true">跑路咯~ 🏃</span>
            <div class="env-seal-tape" aria-hidden="true">老板封条 · 严禁拆封</div>
          </div>
        </div>
      `;
      card.addEventListener('animationend', (e) => {
        if (e.animationName === 'glintFlash') card.classList.remove('glint');
      });
      card.addEventListener('click', () => handleEnvelopeTap(def.id));
      if (window.FxEngine) window.FxEngine.bindHoloCard(card);
      stage.appendChild(card);
    });

    // 默认映射：把 id=2 (¥888.88) 放在居中上排 slot 1，id=1 放在 slot 0
    slots = [0, 3, 1, 2, 4];
    // 首帧立即定位（关闭初始 transition，避免从左上角滑入导致偏左）
    const allCards = stage.querySelectorAll('.envelope-card');
    allCards.forEach((c) => { c.style.transition = 'none'; });
    layoutEnvelopes();
    requestAnimationFrame(() => {
      layoutEnvelopes();
      void stage.offsetWidth;
      allCards.forEach((c) => { c.style.transition = ''; });
    });
  }

  function clearIdleDanmaku() {
    if (idleTimer) {
      clearTimeout(idleTimer);
      idleTimer = null;
    }
    if (idleTimer2) {
      clearTimeout(idleTimer2);
      idleTimer2 = null;
    }
  }

  function spawnDanmaku(text) {
    const layer = $('act1-danmaku');
    if (!layer) return;
    // 只保留最新一条弹幕，避免连点叠成一坨遮挡台词
    layer.innerHTML = '';
    const item = document.createElement('div');
    item.className = 'danmaku-item';
    item.textContent = text;
    layer.appendChild(item);
    setTimeout(() => item.remove(), 6500);
  }

  function startShuffleSequence() {
    if (phase !== 'showcase') return;
    window.AudioEngine.init();
    window.AudioEngine.playTap();
    phase = 'shuffling';

    const btn = $('btn-start-shuffle');
    btn.classList.remove('btn-pulse');
    btn.disabled = true;
    btn.textContent = '洗牌中，死死盯住那个大的...';

    setAct1Boss('smug', '“扣盖！瞪大眼睛盯好了，别跟丢啊。”');

    // 全部扣盖翻背面
    const cards = Array.from(document.querySelectorAll('.envelope-card'));
    cards.forEach((c) => c.classList.add('face-down'));

    // 7 次节奏鲜明、带解说的可追踪换位洗牌（~4.5 秒，拉满盯牌掌控感）
    const swaps = [
      { pair: [2, 0], line: '“瞪大眼睛，别眨眼~”' },
      { pair: [1, 4], line: '“别分心，才刚开始呢。”' },
      { pair: [2, 3], line: '“左拐右拐，跟丢了吧？”' },
      { pair: [0, 4], line: '“我数三二一，你猜它去哪了？”' },
      { pair: [2, 1], line: '“嘿嘿，眼神还挺好嘛……”' },
      { pair: [3, 4], line: '“再晃你最后一下！”' },
      { pair: [1, 0], line: '“最后一手，买定离手！”' },
    ];
    let idx = 0;

    const doSwap = () => {
      if (idx >= swaps.length) {
        // 洗牌结束瞬间，让原本 888.88 的红包边缘极轻闪一下金光
        const target = document.querySelector('.envelope-card[data-id="2"]');
        if (target) {
          target.classList.remove('glint');
          void target.offsetWidth;
          target.classList.add('glint');
        }
        phase = 'picking';
        pickStartTs = performance.now();
        btn.classList.add('hidden');
        $('act1-title').textContent = '选一个吧！（再次强调：严格限选 1 个）';
        setAct1Boss('smug', '“好了，请落子——买定离手！”');
        return;
      }

      const step = swaps[idx];
      const [a, b] = step.pair;
      const temp = slots[a];
      slots[a] = slots[b];
      slots[b] = temp;
      window.AudioEngine.playShuffleTick();
      if (step.line) setAct1Boss('smug', step.line);
      layoutEnvelopes();
      idx += 1;
      scheduleAct1(620, doSwap);
    };

    scheduleAct1(650, doSwap);
  }

  function handleEnvelopeTap(cardId) {
    if (phase !== 'picking') return;
    if (openedIds.has(cardId)) return;
    const now = performance.now();
    // 防连点节拍锁，让每句吐槽都能被看清！
    if (now < flipCooldownUntil) return;

    window.AudioEngine.init();
    clearIdleDanmaku();

    const card = document.querySelector(`.envelope-card[data-id="${cardId}"]`);
    if (!card) return;

    // 第 2 张：明显逃离原槽位 + 留烟尘残影 + 嘲讽，抓到它第三次才开出并夸她反应灵！
    if (openCount === 1 && dodgeCount < 2) {
      if (fleeingCardId !== null && cardId !== fleeingCardId) {
        const fc = document.querySelector(`.envelope-card[data-id="${fleeingCardId}"]`);
        if (fc) {
          fc.classList.remove('glint');
          void fc.offsetWidth;
          fc.classList.add('glint');
        }
        window.AudioEngine.playTauntPop();
        setAct1Boss('smug', '“别点别的呀！刚才溜走那张正得意呢，快追它！”');
        return;
      }
      dodgeCount += 1;
      flipCooldownUntil = now + 520;
      if (dodgeCount === 1) {
        // 首次尝试违规立刻关闭老实人分支并准确记录首次违规用时
        $('btn-honest-accept').classList.add('hidden');
        $('honest-modal').classList.add('hidden');
        window.gameState.firstViolationSec = Number(((now - pickStartTs) / 1000).toFixed(2));
        window.gameState.violationCount = 1;
      }

      const stage = $('envelope-stage');
      const sw = stage.clientWidth || 340;
      const sh = stage.clientHeight || 340;
      const { cardW, cardH, positions } = getSlotCoords(sw, sh);
      const homePos = positions[slots[cardId]];
      const isLeft = homePos.x + cardW / 2 < sw / 2;

      fleeingCardId = cardId;
      // 跳向与原槽位明显错开的空旷位置（绝不与另一张背面红包互换导致看不出逃跑）
      if (dodgeCount === 1) {
        fleePos = {
          rx: isLeft ? 0.80 : 0.20,
          ry: 0.78,
          rot: isLeft ? 10 : -10,
        };
      } else {
        fleePos = {
          rx: 0.50,
          ry: 0.48,
          rot: isLeft ? -11 : 11,
        };
      }
      const fleeTag = card.querySelector('.env-flee-tag');
      if (fleeTag) fleeTag.textContent = dodgeCount === 1 ? '跑路咯~ 🏃' : '抓不着~ 😜';
      card.classList.remove('wobble');
      card.classList.add('fleeing');
      updateEscapeDust(stage, homePos, cardW, cardH, dodgeCount === 1 ? '💨 嗖！溜了！' : '💨 又溜了！');
      layoutEnvelopes();
      window.AudioEngine.playTauntPop();
      window.haptic([20, 20, 20]);
      if (dodgeCount === 1) {
        setAct1Boss('smug', '“哈哈哈哈我就知道你不遵守规则！说好限选一个，手怎么这么快啊？”');
        spawnDanmaku('逃跑成功！有本事你再追一次呀~');
      } else {
        setAct1Boss('smug', '“还追？抓不着抓不着，气不气~ （下次不跑了啦）”');
        spawnDanmaku('最后一次！快抓它！');
      }
      return;
    }

    // 追到逃跑中的第 2 张后，复位到槽位并清除残影，再继续开牌
    if (openCount === 1 && fleeingCardId !== null) {
      if (cardId !== fleeingCardId) {
        const fc = document.querySelector(`.envelope-card[data-id="${fleeingCardId}"]`);
        if (fc) {
          fc.classList.remove('glint');
          void fc.offsetWidth;
          fc.classList.add('glint');
        }
        window.AudioEngine.playTauntPop();
        setAct1Boss('smug', '“就在眼前咯，点那张跳出来的才能抓到！”');
        return;
      }
      const stage = $('envelope-stage');
      card.classList.remove('fleeing');
      fleeingCardId = null;
      fleePos = null;
      updateEscapeDust(stage, null);
      layoutEnvelopes();
    }

    // 第 3 张：不逃了！换新花样——当场贴上“老板封条”，必须撕同一张封条才能打开！
    if (openCount === 2 && sealState !== 'ripped') {
      if (sealState === 'none') {
        sealState = 'sealed';
        sealedCardId = cardId;
        flipCooldownUntil = now + 600;
        card.classList.remove('wobble');
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--ry', '0deg');
        card.classList.add('sealed');
        window.AudioEngine.playStampSlam();
        window.haptic([35, 25]);
        setAct1Boss('smug', '“不逃了不逃了，直接给你贴封条！真以为能硬撕开？”');
        spawnDanmaku('再点一次贴了封条的那张，硬撕开它！');
        return;
      }
      if (sealState === 'sealed') {
        if (cardId !== sealedCardId) {
          const lockedEl = document.querySelector(`.envelope-card[data-id="${sealedCardId}"]`);
          if (lockedEl) {
            lockedEl.classList.remove('glint');
            void lockedEl.offsetWidth;
            lockedEl.classList.add('glint');
          }
          window.AudioEngine.playTauntPop();
          setAct1Boss('smug', '“别想绕开！先把贴了封条的那张撕开！”');
          return;
        }
        sealState = 'ripped';
        card.classList.remove('sealed');
        window.AudioEngine.playPaperRip();
        window.haptic([45, 30, 45]);
        triggerShake($('envelope-stage'), 'sm');
        // 继续往下走打开 ¥1.00 并夸奖！
      }
    }

    flipCooldownUntil = now + 850;

    // 第 5 张：居中放大 -> 进入长按 2.2s 三段蓄力仪式
    if (openCount === 4) {
      openedIds.add(cardId);
      openCount = 5;
      window.gameState.violationCount = 4;
      const vBadge5 = $('act1-violation-badge');
      if (vBadge5) {
        vBadge5.textContent = '违规 ×4';
        vBadge5.classList.remove('hidden');
      }
      holdTargetCardId = cardId;
      phase = 'holding';

      card.classList.add('center-highlight');
      layoutEnvelopes();
      setAct1Boss('beg', '“好吧……最后一个真的归你，长按拆开吧。”');

      scheduleAct1(600, () => {
        if (phase === 'holding') openHoldOverlay();
      });
      return;
    }

    // 第 1~4 张：Absurdle 动态派发
    openedIds.add(cardId);
    const drop = ABSURDLE_DROPS[openCount];
    openCount += 1;

    const vBadge = $('act1-violation-badge');
    if (openCount === 1) {
      window.gameState.watchDurationSec = Number(((now - pickStartTs) / 1000).toFixed(2));
      $('btn-honest-accept').classList.remove('hidden');
      // 停顿超过 2.8 秒飘出挑衅弹幕，继续诱导违规
      idleTimer = setTimeout(() => {
        if (phase === 'picking' && openCount === 1 && dodgeCount === 0) {
          spawnDanmaku('怎么停手了？规矩是死的，人是活的呀……');
          window.AudioEngine.playTauntPop();
        }
      }, 2800);
      idleTimer2 = setTimeout(() => {
        if (phase === 'picking' && openCount === 1 && dodgeCount === 0) {
          spawnDanmaku('旁边那个鼓鼓囊囊的，真的不手贱点一下？');
        }
      }, 5400);
    } else if (openCount === 2) {
      if (window.gameState.firstViolationSec == null) {
        window.gameState.firstViolationSec = Number(((now - pickStartTs) / 1000).toFixed(2));
      }
      window.gameState.violationCount = 1;
      $('btn-honest-accept').classList.add('hidden');
      if (vBadge) {
        vBadge.textContent = '违规 ×1';
        vBadge.classList.remove('hidden');
      }
      window.haptic([25, 40, 25]);
      triggerShake($('envelope-stage'), 'sm');
    } else if (openCount === 3) {
      window.gameState.violationCount = 2;
      $('scene-act1').classList.add('alert-red');
      if (vBadge) {
        vBadge.textContent = '违规 ×2';
        vBadge.classList.remove('hidden');
      }
      window.haptic(35);
      triggerShake($('scene-act1'), 'sm');
    } else if (openCount === 4) {
      window.gameState.violationCount = 3;
      if (vBadge) {
        vBadge.textContent = '违规 ×3';
        vBadge.classList.remove('hidden');
      }
      window.haptic(40);
      // 自动把最后一个未翻开的红包放大居中提示
      const remaining = ENVELOPE_DEFS.find((d) => !openedIds.has(d.id));
      if (remaining) {
        const lastEl = document.querySelector(`.envelope-card[data-id="${remaining.id}"]`);
        if (lastEl) {
          lastEl.classList.remove('glint');
          void lastEl.offsetWidth;
          lastEl.classList.add('center-highlight', 'glint');
          scheduleAct1(180, layoutEnvelopes);
        }
      }
    }

    // 动态篡改这张卡片正面的金额文字
    const front = card.querySelector('.envelope-front');
    if (front) {
      front.classList.remove('jackpot');
      front.querySelector('.env-tag').textContent = drop.sub;
      front.querySelector('.env-amount').textContent = drop.amount;
      front.querySelector('.env-sub').textContent = '已拆开';
    }

    card.classList.remove('face-down', 'wobble');
    window.AudioEngine.playFlip();
    if (openCount === 1) window.AudioEngine.playTauntPop();
    setAct1Boss(drop.mood, drop.bubble);

    // 其余未翻开红包轻微呼吸晃动，诱导违规
    ENVELOPE_DEFS.forEach((d) => {
      if (!openedIds.has(d.id)) {
        const other = document.querySelector(`.envelope-card[data-id="${d.id}"]`);
        if (other && openCount < 4) other.classList.add('wobble');
      }
    });
  }

  /* 第 5 张长按 2.2s 三段蓄力仪式（悬念拉满再骤静打脸） */
  function openHoldOverlay() {
    const overlay = $('hold-overlay');
    const ring = $('hold-ring-fg');
    const tip = $('hold-tip');
    const sub = $('hold-sub');
    const target = $('hold-target');
    const CIRC = 502.65;
    ring.style.strokeDashoffset = String(CIRC);
    tip.textContent = '最后一个大的归你，长按 2.2 秒拆开！';
    sub.textContent = '按住不放，蓄力开启 ¥888.88！';
    target.style.pointerEvents = '';
    overlay.classList.remove('hidden');

    const cancelHold = (e) => {
      if (!holdingActive) return;
      if (e && e.pointerId != null && holdPointerId !== null && e.pointerId !== holdPointerId) return;
      holdingActive = false;
      holdPointerId = null;
      target.classList.remove('holding');
      if (holdRaf) {
        cancelAnimationFrame(holdRaf);
        holdRaf = null;
      }
      window.AudioEngine.stopHeartbeatAbrupt();
      ring.style.strokeDashoffset = String(CIRC);
      sub.textContent = '手松太早啦！再长按满 2.2 秒！';
    };

    const startHold = (e) => {
      e.preventDefault();
      if (phase !== 'holding' || holdingActive) return;
      holdingActive = true;
      holdPointerId = e.pointerId ?? null;
      if (holdPointerId !== null && typeof target.setPointerCapture === 'function') {
        try { target.setPointerCapture(holdPointerId); } catch (_) {}
      }
      holdStartTs = performance.now();
      target.classList.add('holding');
      window.AudioEngine.init();
      window.AudioEngine.startHeartbeat();
      window.haptic(20);

      const step = (now) => {
        if (!holdingActive || phase !== 'holding') return;
        const elapsed = now - holdStartTs;
        const p = Math.min(1, elapsed / 2200);
        ring.style.strokeDashoffset = String(CIRC * (1 - p));
        if (p < 0.38) {
          sub.textContent = `正在核验 ¥888.88 头奖归属…… ${Math.round(p * 100)}%`;
        } else if (p < 0.78) {
          sub.textContent = `金光太刺眼了！${window.CONFIG.myName}正在心痛…… ${Math.round(p * 100)}%`;
        } else {
          sub.textContent = `马上到手！¥888.88 即将入账—— ${Math.round(p * 100)}%`;
        }
        window.AudioEngine.updateHeartbeatProgress(p);

        if (p >= 1) {
          finishHoldReveal();
          return;
        }
        holdRaf = requestAnimationFrame(step);
      };
      holdRaf = requestAnimationFrame(step);
    };

    if (holdBlurHandler) window.removeEventListener('blur', holdBlurHandler);
    holdBlurHandler = () => cancelHold(null);
    window.addEventListener('blur', holdBlurHandler);

    if (holdTouchPrevent) {
      target.removeEventListener('touchstart', holdTouchPrevent);
      holdTouchPrevent = null;
    }
    holdTouchPrevent = (e) => { e.preventDefault(); };
    target.addEventListener('touchstart', holdTouchPrevent, { passive: false });

    target.onpointerdown = startHold;
    target.onpointerup = cancelHold;
    target.onpointercancel = cancelHold;
    target.onlostpointercapture = cancelHold;
    target.oncontextmenu = (e) => e.preventDefault();
  }

  function finishHoldReveal() {
    holdingActive = false;
    holdPointerId = null;
    if (holdRaf) {
      cancelAnimationFrame(holdRaf);
      holdRaf = null;
    }
    if (holdBlurHandler) {
      window.removeEventListener('blur', holdBlurHandler);
      holdBlurHandler = null;
    }
    const target = $('hold-target');
    target.classList.remove('holding');
    target.style.pointerEvents = 'none';
    target.onpointerdown = null;
    target.onpointerup = null;
    target.onpointercancel = null;
    target.onlostpointercapture = null;
    if (holdTouchPrevent) {
      target.removeEventListener('touchstart', holdTouchPrevent);
      holdTouchPrevent = null;
    }

    // 0.45s 骤静黑屏反差！让期待坠落
    window.AudioEngine.stopHeartbeatAbrupt();
    window.haptic([60, 40, 20]);
    phase = 'done';
    $('hold-sub').textContent = '……';
    $('hold-tip').textContent = '开启成功！';

    const nextBtn = $('btn-to-act2-taunt');
    nextBtn.disabled = true;

    scheduleAct1(450, () => {
      $('hold-overlay').classList.add('hidden');
      $('paper-reveal-modal').classList.remove('hidden');
      // 停留 1.1 秒让笑点落地再放行按钮
      scheduleAct1(1100, () => {
        nextBtn.disabled = false;
      });
    });
  }

  /* ---------- 第二幕：挑衅结算 / 黑白监控 / 10连砸机 ---------- */
  function showAct2Subview(subId) {
    ['act2-taunt', 'act2-cctv', 'act2-smash'].forEach((id) => {
      const el = $(id);
      if (el) el.classList.toggle('active', id === subId);
    });
  }

  function clearCctvTimers() {
    cctvTimers.forEach((t) => clearTimeout(t));
    cctvTimers = [];
    if (cctvFrameTimer) {
      clearInterval(cctvFrameTimer);
      cctvFrameTimer = null;
    }
    if (cctvNudgeTimer) {
      clearTimeout(cctvNudgeTimer);
      cctvNudgeTimer = null;
    }
  }

  function clearAct2Resources() {
    smashRoundToken += 1;
    clearCctvTimers();
    if (smashShatterRaf !== null) {
      cancelAnimationFrame(smashShatterRaf);
      smashShatterRaf = null;
    }
    if (smashShatterTimer !== null) {
      clearTimeout(smashShatterTimer);
      smashShatterTimer = null;
    }
  }

  function runCctvTimeline() {
    const screen = $('cctv-screen');
    const stage = $('cctv-stage');
    const speed = $('cctv-speed');
    const zoomBox = $('cctv-zoom-box');
    const envsRow = document.querySelector('.cctv-envelopes');
    const flashlight = $('cctv-flashlight');
    const shutterFlash = $('cctv-shutter-flash');
    const slipup = $('cctv-boss-slipup');
    const hand = $('cctv-sneaky-hand');
    const grabGroup = $('hand-grab-group');
    const billGroup = $('hand-bill-group');
    const peaceGroup = $('hand-peace-group');
    const targetEnv = $('cctv-target-env');
    const envText = $('cctv-env-text');
    const bossPeek = $('cctv-boss-peek');
    const stamp = $('cctv-wanted-stamp');
    const caption = $('cctv-caption');
    const toSmashBtn = $('btn-to-smash');
    const suspect = $('wanted-suspect');

    suspect.textContent = `嫌疑人：${window.CONFIG.myName}`;

    screen.classList.remove('stamp-color');
    stage.classList.remove('zoomed');
    zoomBox.classList.add('hidden');
    if (flashlight) flashlight.classList.add('hidden');
    if (shutterFlash) shutterFlash.classList.add('hidden');
    if (slipup) slipup.classList.add('hidden');
    if (envsRow) envsRow.classList.add('shuffling');
    if ($('cctv-glitch-bar')) $('cctv-glitch-bar').classList.add('hidden');
    hand.className = 'cctv-sneaky-hand';
    grabGroup.setAttribute('opacity', '1');
    if (billGroup) billGroup.setAttribute('opacity', '0');
    peaceGroup.setAttribute('opacity', '0');
    targetEnv.style.opacity = '1';
    envText.textContent = '¥888.88';
    bossPeek.classList.remove('show');
    stamp.classList.add('hidden');
    stamp.classList.remove('slammed');
    toSmashBtn.classList.add('hidden');
    speed.textContent = '1.0x';
    caption.textContent = '正在回放 23:58:14 洗牌监控录像...';
    window.AudioEngine.playCctvStatic(0.75);
    let frameFloat = 1;
    cctvPlaybackSpeed = 1;
    cctvFrameTimer = setInterval(() => {
      if (cctvPlaybackSpeed <= 0) return;
      frameFloat += cctvPlaybackSpeed;
      const fEl = $('cctv-frame');
      if (fEl) fEl.textContent = `F:${String(Math.floor(frameFloat)).padStart(4, '0')}`;
    }, 66);

    cctvTimers.push(setTimeout(() => {
      if (envsRow) envsRow.classList.remove('shuffling');
      cctvPlaybackSpeed = 0;
      speed.textContent = 'PAUSE';
      caption.textContent = '!! 等等！定格！桌底暗格动了一下 !!';
      zoomBox.classList.remove('hidden');
      if (flashlight) flashlight.classList.remove('hidden');
      if ($('cctv-glitch-bar')) $('cctv-glitch-bar').classList.remove('hidden');
      stage.classList.add('zoomed');
      window.AudioEngine.playCctvStatic(0.45);
    }, 1800));

    cctvTimers.push(setTimeout(() => {
      cctvPlaybackSpeed = 0.25;
      speed.textContent = '0.25x 慢动作';
      caption.textContent = '一只鬼鬼祟祟的手从暗格伸了出来……';
      if ($('cctv-glitch-bar')) $('cctv-glitch-bar').classList.add('hidden');
      hand.classList.add('reach');
      bossPeek.classList.add('show');
    }, 3200));

    cctvTimers.push(setTimeout(() => {
      envText.textContent = '白纸条';
      targetEnv.style.opacity = '0.6';
      if (billGroup) billGroup.setAttribute('opacity', '1');
      caption.textContent = '精准抽走 ¥888.88，还塞了张白纸！';
    }, 4850));

    cctvTimers.push(setTimeout(() => {
      grabGroup.setAttribute('opacity', '0');
      peaceGroup.setAttribute('opacity', '1');
      hand.classList.remove('reach');
      hand.classList.add('peace');
      if (shutterFlash) {
        shutterFlash.classList.remove('hidden');
        void shutterFlash.offsetWidth;
      }
      window.AudioEngine.playCameraShutter();
      caption.textContent = '咔嚓！缩回去前居然还对着镜头比了个耶 ✌️！！';
    }, 6100));

    cctvTimers.push(setTimeout(() => {
      cctvPlaybackSpeed = 0;
      hand.classList.remove('peace');
      hand.classList.add('retreat');
      zoomBox.classList.add('hidden');
      if (flashlight) flashlight.classList.add('hidden');
      screen.classList.add('stamp-color');
      stamp.classList.remove('hidden');
      requestAnimationFrame(() => stamp.classList.add('slammed'));
      window.AudioEngine.playStampSlam();
      window.haptic([45, 30, 60]);
      triggerShake(screen, 'md');
      caption.textContent = `证据确凿！嫌疑人：${window.CONFIG.myName}`;
    }, 7600));

    cctvTimers.push(setTimeout(() => {
      if (slipup) slipup.classList.remove('hidden');
      toSmashBtn.classList.remove('hidden');
      window.AudioEngine.playTauntPop();
    }, 8450));
  }

  function startCctvPlayback() {
    clearCctvTimers();
    window.App.showScene('scene-act2');
    showAct2Subview('act2-cctv');
    if (window.App && window.App.playChapterCard) {
      window.App.playChapterCard({
        tag: '第二幕',
        title: '案发现场：调取桌底监控',
        sub: '不对劲……那张 ¥888.88 怎么变成白纸了？！',
        durationMs: 2100,
        onDone: runCctvTimeline,
      });
    } else {
      runCctvTimeline();
    }
  }

  function resetSmashScene() {
    smashRoundToken += 1;
    if (smashShatterRaf !== null) {
      cancelAnimationFrame(smashShatterRaf);
      smashShatterRaf = null;
    }
    if (smashShatterTimer !== null) {
      clearTimeout(smashShatterTimer);
      smashShatterTimer = null;
    }
    smashCount = 0;
    smashDone = false;
    bribeShown = false;
    smashPaused = false;
    $('smash-count').textContent = `(0/${SMASH_TOTAL})`;
    $('smash-pct').textContent = '0%';
    $('smash-meter-fill').style.width = '0%';
    $('smash-siren').classList.add('hidden');
    if ($('smash-siren-icon')) $('smash-siren-icon').classList.add('hidden');
    if ($('smash-fx-layer')) $('smash-fx-layer').innerHTML = '';
    if ($('smash-bribe-modal')) $('smash-bribe-modal').classList.add('hidden');
    if ($('bribe-feedback')) $('bribe-feedback').classList.add('hidden');
    if ($('btn-bribe-fake')) $('btn-bribe-fake').classList.remove('btn-bribe-shrunk');
    if ($('machine-pc-peek')) $('machine-pc-peek').classList.remove('show', 'bright');
    $('machine-wrap').classList.remove('tilted');
    if ($('machine-shake-inner')) $('machine-shake-inner').classList.remove('shake-sm', 'shake-md', 'shake-lg');
    $('machine-panel').classList.remove('broken');
    $('machine-wires').classList.add('hidden');
    $('machine-boss-behind').classList.remove('peek');
    $('machine-display-text').textContent = '¥0.01';
    $('smash-bubble').textContent = '“机器可是我熬夜写的，别真砸啊……”';
    $('smash-boss-img').src = window.getBossAvatarSrc('sweat');
    document.querySelectorAll('.crack-layer').forEach((g) => g.setAttribute('opacity', '0'));
    const cvs = $('smash-canvas');
    const c = cvs.getContext('2d');
    if (c) c.clearRect(0, 0, cvs.width, cvs.height);
  }

  function spawnFlyingBolt() {
    const host = $('machine-bolts');
    if (!host) return;
    const bolt = document.createElement('img');
    bolt.className = 'flying-bolt';
    bolt.src = (window.CONFIG.propIcons && window.CONFIG.propIcons.bolt) || './assets/prop_bolt.webp';
    bolt.alt = '';
    const angle = Math.random() * Math.PI * 2;
    const dist = 90 + Math.random() * 90;
    bolt.style.setProperty('--bx', `${Math.cos(angle) * dist}px`);
    bolt.style.setProperty('--by', `${Math.sin(angle) * dist + 40}px`);
    host.appendChild(bolt);
    setTimeout(() => bolt.remove(), 750);
  }

  function runGlassShatterAndEnterAct3() {
    const token = smashRoundToken;
    const cvs = $('smash-canvas');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = cvs.clientWidth || window.innerWidth;
    const h = cvs.clientHeight || window.innerHeight;
    cvs.width = Math.round(w * dpr);
    cvs.height = Math.round(h * dpr);
    const ctx = cvs.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const shards = [];
    for (let i = 0; i < 42; i++) {
      const size = 18 + Math.random() * 34;
      const pts = [
        [0, -size * 0.6],
        [size * (0.4 + Math.random() * 0.4), size * 0.2],
        [-size * (0.3 + Math.random() * 0.4), size * 0.55],
      ];
      shards.push({
        x: Math.random() * w,
        y: Math.random() * h * 0.65,
        vx: (Math.random() - 0.5) * 420,
        vy: -140 + Math.random() * 220,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        pts,
        alpha: 0.92,
      });
    }

    const start = performance.now();
    let lastTs = start;
    const tick = (now) => {
      if (token !== smashRoundToken) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      const elapsed = now - start;
      ctx.clearRect(0, 0, w, h);

      shards.forEach((s) => {
        s.vy += 980 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rot += s.vrot * dt;
        s.alpha = Math.max(0, 1 - elapsed / 1150);

        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.beginPath();
        ctx.moveTo(s.pts[0][0], s.pts[0][1]);
        ctx.lineTo(s.pts[1][0], s.pts[1][1]);
        ctx.lineTo(s.pts[2][0], s.pts[2][1]);
        ctx.closePath();
        ctx.fillStyle = `rgba(225, 245, 255, ${s.alpha * 0.72})`;
        ctx.strokeStyle = `rgba(255, 255, 255, ${s.alpha})`;
        ctx.lineWidth = 1.6;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });

      if (elapsed < 1180) {
        smashShatterRaf = requestAnimationFrame(tick);
      } else {
        smashShatterRaf = null;
        ctx.clearRect(0, 0, w, h);
        // 短暂暗屏 0.26s 切入第三幕（绑定本轮 token 与 sceneleave 取消）
        smashShatterTimer = setTimeout(() => {
          smashShatterTimer = null;
          if (token !== smashRoundToken) return;
          if (!$('act2-smash').classList.contains('active') || !$('scene-act2').classList.contains('active')) return;
          openAct3Desktop();
        }, 260);
      }
    };
    smashShatterRaf = requestAnimationFrame(tick);
  }

  function spawnSmashHammerFx(stageNum) {
    const layer = $('smash-fx-layer');
    const machine = $('machine-wrap');
    if (!layer || !machine) return;
    const lr = layer.getBoundingClientRect();
    const mr = machine.getBoundingClientRect();
    const cx = (mr.left - lr.left) + mr.width * (0.28 + Math.random() * 0.44);
    const cy = (mr.top - lr.top) + mr.height * (0.24 + Math.random() * 0.42);

    const hammer = document.createElement('img');
    hammer.className = 'smash-hammer-hit';
    hammer.src = (window.CONFIG.propIcons && window.CONFIG.propIcons.hammer) || './assets/prop_hammer.webp';
    hammer.alt = '';
    hammer.style.left = `${cx - 12}px`;
    hammer.style.top = `${cy - 48}px`;
    layer.appendChild(hammer);
    setTimeout(() => hammer.remove(), 360);

    const word = document.createElement('span');
    word.className = 'smash-comic-word';
    word.textContent = COMIC_WORDS[(stageNum - 1) % COMIC_WORDS.length];
    word.style.left = `${cx}px`;
    word.style.top = `${cy - 18}px`;
    layer.appendChild(word);
    setTimeout(() => word.remove(), 620);
  }

  function handleSmashTap() {
    if (smashDone || smashPaused) return;
    window.AudioEngine.init();
    smashCount = Math.min(SMASH_TOTAL, smashCount + 1);
    const pct = Math.round((smashCount / SMASH_TOTAL) * 100);
    window.gameState.machineDamagePct = pct;

    $('smash-count').textContent = `(${smashCount}/${SMASH_TOTAL})`;
    $('smash-pct').textContent = `${pct}%`;
    $('smash-meter-fill').style.width = `${pct}%`;

    const machine = $('machine-wrap');
    const machineShake = $('machine-shake-inner') || machine;
    const bg = $('smash-bg');
    window.AudioEngine.playSmashHit(smashCount);
    window.haptic(smashCount >= 10 ? [40, 25, 60] : 28);
    triggerShake(machineShake, smashCount >= 8 ? 'lg' : 'md');
    if (smashCount >= 5) triggerShake(bg, 'sm');
    spawnSmashHammerFx(smashCount);

    const stageCfg = SMASH_STAGES.find((s) => smashCount <= s.max) || SMASH_STAGES[SMASH_STAGES.length - 1];
    $('smash-boss-img').src = window.getBossAvatarSrc(stageCfg.mood);
    $('smash-bubble').textContent = stageCfg.line;

    // 递进屏幕故障文字
    const lcd = $('machine-display-text');
    if (smashCount === 3) lcd.textContent = '¥0.01?';
    if (smashCount === 5) lcd.textContent = 'ERR_888';
    if (smashCount === 8) lcd.textContent = '救命!!';
    if (smashCount === 10) lcd.textContent = 'NO SIG!';

    if (smashCount <= 2) {
      spawnFlyingBolt();
      spawnFlyingBolt();
    }
    if (smashCount >= 3) {
      document.querySelector('.crack-layer[data-stage="1"]').setAttribute('opacity', '1');
    }
    if (smashCount === 6 && !bribeShown) {
      bribeShown = true;
      smashPaused = true;
      window.AudioEngine.playTauntPop();
      if ($('smash-bribe-modal')) $('smash-bribe-modal').classList.remove('hidden');
      return;
    }
    if (smashCount >= 4 && $('machine-pc-peek')) {
      $('machine-pc-peek').classList.add('show');
    }
    if (smashCount >= 6) {
      document.querySelector('.crack-layer[data-stage="2"]').setAttribute('opacity', '1');
      $('machine-boss-behind').classList.add('peek');
    }
    if (smashCount >= 8) {
      document.querySelector('.crack-layer[data-stage="3"]').setAttribute('opacity', '1');
      $('machine-panel').classList.add('broken');
      $('machine-wires').classList.remove('hidden');
      if ($('machine-pc-peek')) $('machine-pc-peek').classList.add('bright');
    }
    if (smashCount >= 10) {
      machine.classList.add('tilted');
      $('smash-siren').classList.remove('hidden');
      if ($('smash-siren-icon')) $('smash-siren-icon').classList.remove('hidden');
    }
    if (smashCount >= SMASH_TOTAL) {
      smashDone = true;
      window.AudioEngine.playGlassShatter();
      window.haptic([80, 40, 120]);
      runGlassShatterAndEnterAct3();
    }
  }

  /* ---------- 第三幕：复古 Win98 桌面 ---------- */
  function updateWin98Clock() {
    const el = $('win98-clock');
    if (!el) return;
    const d = new Date();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    el.textContent = `${hh}:${mm}`;
  }

  function clearWin98Emergency() {
    if (emergencyTimer) { clearTimeout(emergencyTimer); emergencyTimer = null; }
    if (emergencyTickTimer) { clearInterval(emergencyTickTimer); emergencyTickTimer = null; }
    if (bsodTimer) { clearTimeout(bsodTimer); bsodTimer = null; }
    if ($('win98-emergency')) $('win98-emergency').classList.add('hidden');
    if ($('win98-bsod')) $('win98-bsod').classList.add('hidden');
  }

  function clearAct3Resources() {
    clearWin98Emergency();
    if (win98ClockTimer) {
      clearInterval(win98ClockTimer);
      win98ClockTimer = null;
    }
    if (window.FxEngine) window.FxEngine.stop('win98Stars');
  }

  function syncWin98Backdrop() {
    const bd = $('win98-modal-backdrop');
    if (!bd) return;
    const anyOpen = ['win98-window', 'win98-error-dialog', 'win98-vault-hint']
      .some((id) => {
        const el = $(id);
        return el && !el.classList.contains('hidden');
      });
    bd.classList.toggle('hidden', !anyOpen);
  }

  function closeAllWin98Dialogs() {
    ['win98-window', 'win98-error-dialog', 'win98-vault-hint'].forEach((id) => {
      const el = $(id);
      if (el) el.classList.add('hidden');
    });
    syncWin98Backdrop();
  }

  function triggerBossInspection() {
    if (emergencyTriggered) return;
    if (!$('scene-act3').classList.contains('active')) return;
    emergencyTriggered = true;
    const em = $('win98-emergency');
    const tEl = $('win98-em-timer');
    const bossEl = $('win98-em-boss');
    if (!em || !tEl) return;
    if (bossEl) bossEl.textContent = window.CONFIG.myName;
    let leftMs = 5000;
    tEl.textContent = '5.0s';
    em.classList.remove('hidden');
    window.AudioEngine.playSpotlightAlarm();
    window.haptic([40, 30, 40]);

    emergencyTickTimer = setInterval(() => {
      leftMs -= 100;
      if (leftMs <= 0) {
        clearInterval(emergencyTickTimer);
        emergencyTickTimer = null;
        em.classList.add('hidden');
        window.gameState.caughtCount = (window.gameState.caughtCount || 0) + 1;
        window.AudioEngine.playTauntPop();
        window.showToast(`抓包！${window.CONFIG.myName}发现了你在偷看电脑！快冲进金库！`, 2800);
        return;
      }
      tEl.textContent = `${(leftMs / 1000).toFixed(1)}s`;
    }, 100);
  }

  function openAct3Desktop() {
    clearAct3Resources();
    emergencyTriggered = false;
    window.App.showScene('scene-act3');
    closeAllWin98Dialogs();
    if ($('win98-start-menu')) $('win98-start-menu').classList.add('hidden');
    if ($('win98-balloon')) {
      $('win98-balloon').textContent = `🕵️ 发现${window.CONFIG.myName}的私人主机！先翻翻桌上的罪证再开金库吧~`;
      $('win98-balloon').classList.remove('hidden');
    }
    document.querySelectorAll('.win98-icon').forEach((el) => el.classList.remove('visited'));
    $('win98-task-owner').textContent = `${window.CONFIG.myName}的私人电脑`;
    updateWin98Clock();
    if (win98ClockTimer) clearInterval(win98ClockTimer);
    win98ClockTimer = setInterval(updateWin98Clock, 15000);
    window.AudioEngine.playWin98Boot();
    if (window.FxEngine) window.FxEngine.startWin98Starfield($('win98-starfield'));
    if (window.App && window.App.playChapterCard) {
      window.App.playChapterCard({
        tag: '第三幕',
        title: '砸穿机器，闯入私人后台',
        sub: `抽奖机后面竟然连着${window.CONFIG.myName}的老古董电脑……`,
        durationMs: 2100,
      });
    }
  }

  function openWin98File(kind, forceVault = false) {
    window.AudioEngine.playWin98Click();
    if ($('win98-start-menu')) $('win98-start-menu').classList.add('hidden');
    if (kind === 'destroy') {
      closeAllWin98Dialogs();
      window.AudioEngine.playWin98Error();
      window.haptic([30, 30, 30]);
      if ($('win98-error-dialog')) $('win98-error-dialog').classList.remove('hidden');
      syncWin98Backdrop();
      return;
    }
    if (kind === 'vault') {
      const hasReadEvidence = window.gameState.filesOpened.includes('plan') || window.gameState.filesOpened.includes('log');
      if (!forceVault && !hasReadEvidence) {
        closeAllWin98Dialogs();
        window.AudioEngine.playTauntPop();
        if ($('win98-vault-hint')) $('win98-vault-hint').classList.remove('hidden');
        syncWin98Backdrop();
        return;
      }
      if (!window.gameState.filesOpened.includes('vault')) {
        window.gameState.filesOpened.push('vault');
      }
      closeAllWin98Dialogs();
      clearAct3Resources();
      window.Acts4to5.enterHackStage();
      return;
    }

    if (!window.gameState.filesOpened.includes(kind)) {
      window.gameState.filesOpened.push(kind);
    }
    const iconEl = document.querySelector(`.win98-icon[data-file="${kind}"]`);
    if (iconEl) iconEl.classList.add('visited');
    if ($('win98-balloon') && (kind === 'plan' || kind === 'log')) {
      $('win98-balloon').textContent = '证据已到手！现在可以点【老板私人金库.exe】算账了！';
      if (!emergencyTriggered && !emergencyTimer) {
        emergencyTimer = setTimeout(triggerBossInspection, 3000);
      }
    }

    const win = $('win98-window');
    const title = $('win98-win-title');
    const body = $('win98-win-body');
    const status = $('win98-status');

    if (kind === 'plan') {
      title.textContent = '黑幕策划案.txt - 记事本';
      status.textContent = '老板绝密 · 已泄露';
      body.innerHTML = `
        <strong>《2027 元旦红包防中奖策划案》</strong><br /><br />
        1. 先亮出 ¥888.88 把她勾住；<br />
        2. 不管点哪张都先塞一分钱；<br />
        3. 以她的性格，绝对会偷偷点剩下的；<br />
        4. 趁洗牌把大奖顺走；<br />
        5. 藏好监控——算了，她应该没那么机灵。<br /><br />
        <del>（计划执行失败：严重低估对方拆家能力）</del>
        <div class="secret-tip">
          <strong>机密备注：</strong>万一金库失控，千万别让她点到我的头像，打多了我会掉私房钱。
        </div>
      `;
    } else if (kind === 'log') {
      const gs = window.gameState;
      const safeName = window.escapeHtml(gs.herName);
      const watchText = gs.watchDurationSec > 0 ? `${gs.watchDurationSec.toFixed(2)} 秒` : '一眼盯穿';
      const firstVText = gs.isHonestBranch
        ? '0 次违规 · 罕见老实人，老板被迫自首'
        : `${(gs.firstViolationSec ?? 2.18).toFixed(2)} 秒（手速果断）`;
      const violCountText = gs.isHonestBranch
        ? '0 次（全场唯一守规矩选手）'
        : `${gs.violationCount} 次`;
      const evalText = gs.isHonestBranch
        ? '“居然真的只点一个……老板既感动又慌得一批。”'
        : '“虽然完全不守规矩，但老板似乎很乐意惯着。”';

      title.textContent = '受害者行为日志.txt - 记事本';
      status.textContent = `记录对象：${gs.herName}`;
      body.innerHTML = `
        <strong>【实时抓取 · 受害者行为档案】</strong><br /><br />
        • 建档昵称：<strong>${safeName}</strong><br />
        • 红包盯牌时长：<strong>${watchText}</strong><br />
        • 首次违规用时：<strong>${firstVText}</strong><br />
        • 累计违规翻牌：<strong>${violCountText}</strong><br />
        • 抽奖设备损毁度：<strong>${gs.machineDamagePct || 100}%</strong><br />
        • 对老板信任度：<strong>0%</strong><br /><br />
        <strong>综合评估：</strong><br />
        ${evalText}
      `;
    } else if (kind === 'trash') {
      title.textContent = '回收站 (老板良心) - 资源管理器';
      status.textContent = '2 个对象 · 0 字节可用良心';
      body.innerHTML = `
        <strong>【已删除 / 被遗弃的秘密】</strong><br /><br />
        • <code>老板良心.tmp</code> —— <strong>0 KB</strong>（已彻底清空，无法还原）<br />
        • <code>888.88真红包备份.zip</code> —— <strong>已加密</strong><br />
        <span style="color:#666;">（解压密码：等老板哪天中彩票再告诉你）</span><br /><br />
        <div class="secret-tip">
          <strong>系统提示：</strong>与其翻回收站，不如直接打开 <strong>【老板私人金库.exe】</strong> 搬空他的私房钱！
        </div>
      `;
    }

    closeAllWin98Dialogs();
    win.classList.remove('hidden');
    body.scrollTop = 0;
    syncWin98Backdrop();
  }

  /* ---------- 事件绑定与初始化 ---------- */
  function bindEvents() {
    if (listenersBound) return;
    listenersBound = true;

    // 开场昵称登记
    $('checkin-boss-name').textContent = window.CONFIG.myName;
    const chipBox = $('quick-nick-chips');
    chipBox.innerHTML = '';
    window.CONFIG.quickNicknames.forEach((nick) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip-btn';
      b.textContent = nick;
      b.addEventListener('click', () => {
        window.AudioEngine.init();
        window.AudioEngine.playTap();
        $('input-her-name').value = nick;
      });
      chipBox.appendChild(b);
    });

    $('btn-checkin-go').addEventListener('click', () => {
      window.AudioEngine.init();
      window.AudioEngine.playTap();
      const raw = $('input-her-name').value.trim();
      const finalName = raw || window.CONFIG.defaultHerName;
      window.gameState.herName = finalName;
      window.Store.saveNickname(finalName);
      enterAct1();
    });

    // 第一幕
    $('btn-start-shuffle').addEventListener('click', startShuffleSequence);

    $('btn-honest-accept').addEventListener('click', () => {
      if (openCount !== 1 || dodgeCount > 0) return;
      window.AudioEngine.playTauntPop();
      clearIdleDanmaku();
      $('honest-modal').classList.remove('hidden');
    });
    $('btn-honest-continue').addEventListener('click', () => {
      window.AudioEngine.playTap();
      $('honest-modal').classList.add('hidden');
      setAct1Boss('smug', '“这才对嘛！继续点继续点，别客气！”');
    });
    $('btn-honest-cctv').addEventListener('click', () => {
      if (openCount !== 1 || dodgeCount > 0) return;
      window.AudioEngine.playTap();
      window.gameState.isHonestBranch = true;
      window.gameState.violationCount = 0;
      $('honest-modal').classList.add('hidden');
      startCctvPlayback();
    });

    $('btn-to-act2-taunt').addEventListener('click', () => {
      window.AudioEngine.playTauntPop();
      $('paper-reveal-modal').classList.add('hidden');
      window.App.showScene('scene-act2');
      showAct2Subview('act2-taunt');
      $('taunt-feedback').classList.add('hidden');
      const acceptBtn = $('btn-accept-reality');
      acceptBtn.classList.remove('btn-accept-shrunk');
      acceptBtn.textContent = '含泪接受现实';
      $('btn-open-cctv').classList.remove('btn-nudge');
    });

    // 第二幕挑衅
    $('btn-accept-reality').addEventListener('click', () => {
      window.AudioEngine.playTauntPop();
      const acceptBtn = $('btn-accept-reality');
      acceptBtn.classList.add('btn-accept-shrunk');
      acceptBtn.textContent = '真忍了？（点不动了）';
      const fb = $('taunt-feedback');
      fb.textContent = '哈哈哈哈真忍了？不行不行，我演了半天戏你倒是查监控啊！';
      fb.classList.remove('hidden');
      const cctvBtn = $('btn-open-cctv');
      cctvBtn.classList.remove('btn-nudge');
      triggerShake(cctvBtn, 'sm');
      if (cctvNudgeTimer) clearTimeout(cctvNudgeTimer);
      cctvNudgeTimer = setTimeout(() => {
        cctvNudgeTimer = null;
        if ($('act2-taunt').classList.contains('active')) cctvBtn.classList.add('btn-nudge');
      }, 380);
    });
    $('btn-open-cctv').addEventListener('click', () => {
      window.AudioEngine.playTap();
      startCctvPlayback();
    });
    $('btn-to-smash').addEventListener('click', () => {
      window.AudioEngine.playTap();
      clearCctvTimers();
      resetSmashScene();
      showAct2Subview('act2-smash');
    });
    $('btn-smash').addEventListener('click', handleSmashTap);

    // 砸机第 6 下封口费陷阱弹窗
    if ($('btn-bribe-fake')) {
      $('btn-bribe-fake').addEventListener('click', () => {
        window.AudioEngine.playTauntPop();
        $('btn-bribe-fake').classList.add('btn-bribe-shrunk');
        if ($('bribe-feedback')) $('bribe-feedback').classList.remove('hidden');
        triggerShake($('btn-bribe-fake'), 'sm');
      });
    }
    if ($('btn-bribe-continue')) {
      $('btn-bribe-continue').addEventListener('click', () => {
        window.AudioEngine.playTap();
        smashPaused = false;
        if ($('smash-bribe-modal')) $('smash-bribe-modal').classList.add('hidden');
        document.querySelector('.crack-layer[data-stage="2"]').setAttribute('opacity', '1');
        $('machine-boss-behind').classList.add('peek');
      });
    }

    // 第三幕 Win98
    document.querySelectorAll('.win98-icon').forEach((btn) => {
      btn.addEventListener('click', () => {
        openWin98File(btn.getAttribute('data-file'));
      });
    });
    $('btn-win98-close').addEventListener('click', () => {
      window.AudioEngine.playWin98Click();
      $('win98-window').classList.add('hidden');
      syncWin98Backdrop();
    });
    $('btn-win98-open-vault').addEventListener('click', () => {
      openWin98File('vault');
    });
    $('btn-win98-start').addEventListener('click', () => {
      window.AudioEngine.playWin98Click();
      const menu = $('win98-start-menu');
      if (menu) menu.classList.toggle('hidden');
    });
    const desktop = document.querySelector('.win98-desktop');
    if (desktop) {
      desktop.addEventListener('pointerdown', (e) => {
        const menu = $('win98-start-menu');
        if (!menu || menu.classList.contains('hidden')) return;
        const startBtn = $('btn-win98-start');
        if (menu.contains(e.target) || (startBtn && startBtn.contains(e.target))) return;
        menu.classList.add('hidden');
      });
    }
    document.querySelectorAll('[data-start-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openWin98File(btn.getAttribute('data-start-action'));
      });
    });
    const closeErr = () => {
      window.AudioEngine.playWin98Click();
      if ($('win98-error-dialog')) $('win98-error-dialog').classList.add('hidden');
      syncWin98Backdrop();
    };
    if ($('btn-win98-err-close')) $('btn-win98-err-close').addEventListener('click', closeErr);
    if ($('btn-win98-err-ok')) $('btn-win98-err-ok').addEventListener('click', closeErr);
    const closeVaultHint = () => {
      window.AudioEngine.playWin98Click();
      if ($('win98-vault-hint')) $('win98-vault-hint').classList.add('hidden');
      syncWin98Backdrop();
    };
    if ($('btn-vault-hint-close')) $('btn-vault-hint-close').addEventListener('click', closeVaultHint);
    if ($('btn-vault-read-plan')) {
      $('btn-vault-read-plan').addEventListener('click', () => {
        closeVaultHint();
        openWin98File('plan');
      });
    }
    if ($('btn-vault-force-open')) {
      $('btn-vault-force-open').addEventListener('click', () => {
        closeVaultHint();
        openWin98File('vault', true);
      });
    }
    if ($('btn-win98-bsod')) {
      $('btn-win98-bsod').addEventListener('click', () => {
        if (emergencyTickTimer) { clearInterval(emergencyTickTimer); emergencyTickTimer = null; }
        if ($('win98-emergency')) $('win98-emergency').classList.add('hidden');
        if ($('win98-bsod')) $('win98-bsod').classList.remove('hidden');
        window.gameState.bsodDodged = true;
        window.AudioEngine.playBsodBeep();
        window.haptic([25, 30]);
        if (bsodTimer) clearTimeout(bsodTimer);
        bsodTimer = setTimeout(() => {
          bsodTimer = null;
          if ($('win98-bsod')) $('win98-bsod').classList.add('hidden');
          if (!$('scene-act3').classList.contains('active')) return;
          window.showToast(`躲过查岗！${window.CONFIG.myName}以为电脑真死机走开了~`, 2600);
        }, 1800);
      });
    }
    $('scene-act1').addEventListener('sceneleave', clearAct1Timers);
    $('scene-act2').addEventListener('sceneleave', clearAct2Resources);
    $('scene-act3').addEventListener('sceneleave', clearAct3Resources);

    window.addEventListener('resize', () => {
      if ($('scene-act1').classList.contains('active')) {
        layoutEnvelopes();
      }
    });
  }

  function enterCheckin() {
    bindEvents();
    hydrateBossAvatars();
    const saved = window.Store.loadNickname();
    if (saved) $('input-her-name').value = saved;
    window.App.showScene('scene-checkin');
    if (window.FxEngine) window.FxEngine.startAmbientGold($('checkin-ambient-canvas'), 'checkinGold');
  }

  function enterAct1() {
    bindEvents();
    hydrateBossAvatars();
    clearAct1Timers();
    clearAct2Resources();
    clearAct3Resources();

    phase = 'showcase';
    openedIds = new Set();
    openCount = 0;
    flipCooldownUntil = 0;
    dodgeCount = 0;
    fleeingCardId = null;
    fleePos = null;
    sealState = 'none';
    sealedCardId = null;
    holdingActive = false;
    holdTargetCardId = null;

    $('scene-act1').classList.remove('alert-red');
    if ($('act1-violation-badge')) $('act1-violation-badge').classList.add('hidden');
    $('paper-reveal-modal').classList.add('hidden');
    $('honest-modal').classList.add('hidden');
    $('hold-overlay').classList.add('hidden');
    $('act1-title').textContent = '盯紧那个大的，每人严格限选 1 个！';
    const startBtn = $('btn-start-shuffle');
    startBtn.classList.remove('hidden');
    startBtn.classList.add('btn-pulse');
    startBtn.disabled = false;
    startBtn.textContent = '盯紧了，开始洗牌';
    $('btn-honest-accept').classList.add('hidden');
    setAct1Boss('smug', `“${window.gameState.herName}，先看好 888.88 在哪儿，眨眼算你输。”`);

    renderEnvelopes();
    window.App.showScene('scene-act1');
    if (window.FxEngine) {
      window.FxEngine.stop('checkinGold');
      window.FxEngine.startAmbientGold($('act1-ambient-canvas'), 'act1Gold');
    }
    // showScene 变为 flex 后再精确对齐一次（无过渡）
    const stage = $('envelope-stage');
    if (stage) {
      const cards = stage.querySelectorAll('.envelope-card');
      cards.forEach((c) => { c.style.transition = 'none'; });
      layoutEnvelopes();
      void stage.offsetWidth;
      cards.forEach((c) => { c.style.transition = ''; });
    }
    if (window.App && window.App.playChapterCard) {
      window.App.playChapterCard({
        tag: '第一幕',
        title: '绝对公平（？）的红包局',
        sub: `${window.CONFIG.myName}拍胸脯保证：盯紧 ¥888.88，绝无暗箱。`,
        durationMs: 2100,
      });
    }
  }

  return {
    hydrateBossAvatars,
    enterCheckin,
    enterAct1,
    openAct3Desktop,
  };
})();
