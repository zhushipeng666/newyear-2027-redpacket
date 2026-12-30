/* 《2027 · 不太正规的红包领取中心》场景切换与启动 */
window.App = (function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const audio = window.AudioEngine;
  const params = new URLSearchParams(window.location.search);
  let sessionReceipt = null;
  let curtainTimer = null;
  let curtainSkipTimer = null;
  let curtainCallback = null;

  function dismissChapterCurtain(runCallback = false) {
    const el = $('chapter-curtain');
    if (curtainTimer) { clearTimeout(curtainTimer); curtainTimer = null; }
    if (curtainSkipTimer) { clearTimeout(curtainSkipTimer); curtainSkipTimer = null; }
    const cb = curtainCallback;
    curtainCallback = null;
    if (el) {
      el.classList.add('hidden');
      el.classList.remove('fade-out');
      el.onclick = null;
    }
    if (runCallback && typeof cb === 'function') cb();
  }

  function playChapterCard({ tag = '', title = '', sub = '', durationMs = 2000, onDone = null } = {}) {
    dismissChapterCurtain(false);
    const el = $('chapter-curtain');
    if (!el) {
      if (typeof onDone === 'function') onDone();
      return;
    }
    $('chapter-tag').textContent = tag;
    $('chapter-title').textContent = title;
    $('chapter-sub').textContent = sub;
    const bar = $('chapter-progress-bar');
    const skip = $('chapter-skip-hint');
    skip.classList.add('hidden');
    bar.style.transition = 'none';
    bar.style.width = '0%';
    el.classList.remove('hidden', 'fade-out');
    void el.offsetWidth;
    bar.style.transition = `width ${durationMs}ms linear`;
    bar.style.width = '100%';
    curtainCallback = onDone;

    let canSkip = false;
    curtainSkipTimer = setTimeout(() => {
      canSkip = true;
      skip.classList.remove('hidden');
    }, 600);
    el.onclick = () => {
      if (!canSkip) return;
      audio.playTap();
      dismissChapterCurtain(true);
    };
    curtainTimer = setTimeout(() => {
      el.classList.add('fade-out');
      curtainTimer = setTimeout(() => dismissChapterCurtain(true), 240);
    }, durationMs);
  }

  function showScene(sceneId) {
    dismissChapterCurtain(false);
    const next = $(sceneId);
    if (!next || !next.classList.contains('scene')) return;
    const current = document.querySelector('.scene.active');
    if (current) {
      // 同一幕的子阶段重入也需释放旧画布、监听器和延迟回调。
      current.dispatchEvent(new Event('sceneleave'));
      if (current !== next) current.classList.remove('active');
    }
    if (window.FxEngine) window.FxEngine.stopAll();
    audio.stopHeartbeatAbrupt();
    audio.stopPrinterBuzz();
    $('global-toast').classList.remove('show');
    next.classList.add('active');
    const gs = window.gameState;
    $('replay-banner').classList.toggle('hidden', !gs.isReplayMode);
    $('app').classList.toggle('has-replay-banner', Boolean(gs.isReplayMode));
    if (sceneId === 'scene-act5' && !gs.isReplayMode && gs.receiptCode) {
      // 禁用本地存储时，当前页面内仍能查看首轮凭证。
      sessionReceipt = { ...gs };
    }
  }

  function openReceipt(receipt) {
    window.gameState = { ...window.createFreshGameState(false), ...receipt, isReplayMode: false };
    window.Acts4to5.enterAct5(receipt, { animatePrint: false, isRevisit: true });
  }

  function showLockedReceipt() {
    const locked = window.Store.loadLockedReceipt();
    const receipt = locked || sessionReceipt;
    if (!receipt) {
      window.showToast('本机还没有锁定的赔偿凭证。');
      return;
    }
    // 前三幕的洗牌、碎屏、桌面时钟封装在私有闭包中，没有退出接口。
    // 中途退出二刷时重新走锁票启动路径，避免旧回调覆盖小票。
    if (locked && window.gameState.isReplayMode &&
        document.querySelector('#scene-act1.active, #scene-act2.active, #scene-act3.active')) {
      const url = new URL(window.location.href);
      url.searchParams.delete('fresh');
      url.searchParams.delete('verify');
      window.location.replace(url.href);
      return;
    }
    openReceipt(receipt);
  }

  function setupVerifier() {
    const modal = $('verify-modal');
    const result = $('verify-result');
    modal.classList.remove('hidden');
    $('btn-verify-calc').addEventListener('click', () => {
      const name = $('verify-her').value.trim() || window.CONFIG.defaultHerName;
      const amount = $('verify-amount').value.trim();
      const cents = window.MoneyUtil.toCents(amount);
      if (!/^\d+(?:\.\d{1,2})?$/.test(amount) || !Number.isSafeInteger(cents)) {
        result.textContent = '请输入有效金额，最多保留两位小数。';
        return;
      }
      result.textContent = window.computeAntiTamperCode(
        cents, name, window.CONFIG.myName, window.CONFIG.secretSalt
      );
    });
    $('btn-verify-close').addEventListener('click', () => modal.classList.add('hidden'));
  }

  function syncViewportHeight() {
    const app = $('app');
    if (!app) return;
    if (window.visualViewport && window.visualViewport.height > 0) {
      app.style.height = `${Math.round(window.visualViewport.height)}px`;
    } else {
      app.style.height = '';
    }
  }

  function recoverIosViewport() {
    try { window.scrollTo(0, 0); } catch (_) {}
    syncViewportHeight();
    setTimeout(() => {
      try { window.scrollTo(0, 0); } catch (_) {}
      syncViewportHeight();
    }, 120);
    setTimeout(() => {
      try { window.scrollTo(0, 0); } catch (_) {}
      syncViewportHeight();
    }, 320);
  }

  function init() {
    window.Acts1to3.hydrateBossAvatars();
    syncViewportHeight();
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', syncViewportHeight);
      window.visualViewport.addEventListener('scroll', () => {
        try { window.scrollTo(0, 0); } catch (_) {}
        syncViewportHeight();
      });
    }
    window.addEventListener('resize', syncViewportHeight);
    document.addEventListener('focusout', (e) => {
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') recoverIosViewport();
    });
    const mute = $('btn-mute');
    function syncMute(muted) {
      $('mute-icon').textContent = muted ? '🔇' : '🔊';
      mute.setAttribute('aria-pressed', String(muted));
    }
    syncMute(audio.isMuted());
    mute.addEventListener('click', () => syncMute(audio.toggleMute()));
    $('btn-back-locked').addEventListener('click', () => window.App.showLockedReceipt());
    const locked = window.Store.loadLockedReceipt();
    if (locked && params.get('fresh') !== '1') {
      openReceipt(locked);
    } else {
      if (locked) {
        // 即使加了 ?fresh=1，若本机已有锁定凭证仍进入二刷娱乐模式，绝不覆盖首票
        window.gameState = window.createFreshGameState(true);
      }
      window.Acts1to3.enterCheckin();
    }
    if (params.get('verify') === '1') setupVerifier();
  }

  document.addEventListener('DOMContentLoaded', init, { once: true });
  return { showScene, showLockedReceipt, playChapterCard, dismissChapterCurtain };
})();
