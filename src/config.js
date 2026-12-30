/* =====================================================================
 * 《2027 · 不太正规的红包领取中心》全局配置与状态中心
 * 顶部 CONFIG 集中管理所有可定制项，改几行就能发给不同朋友！
 * ===================================================================== */

window.CONFIG = {
  // 责任人 / 老板名称（监控通缉令、小票、暗码都会联动）
  myName: '朱世鹏',

  // 若对方未填写昵称时的默认兜底称呼
  defaultHerName: '神秘VIP',

  // 开场快捷昵称选项（点一下即可填入）
  quickNicknames: ['暴躁大女主', '头号幸运儿', '拆家小能手'],

  // 老板真实照片覆盖（留空则自动使用内置的 5 表情 3D Q版潮玩头像）
  // 如需换脸，填入图片 URL 或 Base64 字符串即可，例如: 'https://xxx/me.jpg'
  bossAvatarUrl: '',

  // 5 种情绪状态对应的开源影棚级 3D 表情（Microsoft Fluent Emoji 3D, MIT）
  bossAvatars: {
    smug: './assets/boss_smug.webp',       // 得意坏笑
    sweat: './assets/boss_sweat.webp',     // 慌张冒汗
    beg: './assets/boss_beg.webp',         // 惨叫求饶
    surrender: './assets/boss_surrender.webp', // 举白旗投降
    deadpan: './assets/boss_deadpan.webp', // 生无可恋躺平
  },

  // 全部 3D 道具与互动图标（Microsoft Fluent Emoji 3D, MIT）
  propIcons: {
    coin: './assets/prop_coin.webp',
    bag: './assets/prop_bag.webp',
    packet: './assets/prop_packet.webp',
    diamond: './assets/prop_diamond.webp',
    crown: './assets/prop_crown.webp',
    hourglass: './assets/prop_hourglass.webp',
    bomb: './assets/prop_bomb.webp',
    peace: './assets/prop_peace.webp',
    bolt: './assets/prop_bolt.webp',
    spark: './assets/prop_spark.webp',
    confetti: './assets/prop_confetti.webp',
    hammer: './assets/prop_hammer.webp',
    siren: './assets/prop_siren.webp',
    chains: './assets/prop_chains.webp',
    trophy: './assets/prop_trophy.webp',
    sparkles: './assets/prop_sparkles.webp',
  },

  // 当前生效预算（推荐版定制：严格锁定最终金额 ¥88.00 ～ ¥128.88）
  // 保底: 78.00 + 0.00 + 10.00 = ¥88.00
  // 封顶: 88.88 + 30.00 + 10.00 = ¥128.88
  budget: {
    slotMin: 78.00,      // 老虎机保底金额（元）
    slotMax: 88.88,      // 老虎机封顶金额（元）
    grabCap: 30.00,      // 10秒抢钱收益上限（元）
    compensation: 10.00, // 老板作弊精神损失赔偿（元，可设 0 并入抢钱上限）
  },

  /* 其他预设档位参考（需要切换时复制替换上面的 budget）：
   * 轻量版 (¥28.00~¥66.88):  { slotMin: 20.00, slotMax: 38.88, grabCap: 20.00, compensation: 8.00 }
   * 进阶版 (¥44.00~¥99.88):  { slotMin: 36.00, slotMax: 66.88, grabCap: 25.00, compensation: 8.00 }
   * 推荐原版(¥62.00~¥128.88): { slotMin: 52.00, slotMax: 88.88, grabCap: 30.00, compensation: 10.00 }
   * 推荐定制(¥88.00~¥128.88): { slotMin: 78.00, slotMax: 88.88, grabCap: 30.00, compensation: 10.00 }
   * 豪华版 (¥76.00~¥168.88): { slotMin: 66.00, slotMax: 118.88, grabCap: 40.00, compensation: 10.00 }
   * 至尊版 (¥98.00~¥198.88): { slotMin: 88.00, slotMax: 158.88, grabCap: 30.00, compensation: 10.00 }
   */

  // 小票底部走心附言
  closingPS: 'PS：前面的坑是故意挖的，但想让你 2027 开心也是认真的。新年快乐，截图发我，愿赌服输。',

  // 生成 4 位防伪暗码的简易校验盐值（老板可用网址后加 ?verify=1 核验）
  secretSalt: 'ZSP-2027-NY-LUCKY',

  // 本地持久化存储键名（按路径与版本隔离，避免同域名下不同分享链接互串旧存档）
  storageKeys: (function () {
    const scope = (typeof location !== 'undefined' && location.pathname
      ? location.pathname.replace(/\/index\.html$/i, '').replace(/\/+$/, '')
      : '') || '/';
    return {
      lockedReceipt: `redpacket_2027_locked_receipt_v45::${scope}`,
      nickname: `redpacket_2027_her_name_v45::${scope}`,
    };
  })(),
};

/* ---------- 金额与防伪工具（全程整数“分”运算，杜绝浮点误差） ---------- */
window.MoneyUtil = {
  toCents(yuan) {
    return Math.round(Number(yuan || 0) * 100);
  },
  formatYuan(cents, withSymbol = true) {
    const safe = Math.max(0, Math.round(Number(cents || 0)));
    const str = (safe / 100).toFixed(2);
    return withSymbol ? `¥${str}` : str;
  },
  getBudgetCents() {
    const b = window.CONFIG.budget;
    return {
      slotMin: this.toCents(b.slotMin),
      slotMax: this.toCents(b.slotMax),
      grabCap: this.toCents(b.grabCap),
      comp: this.toCents(b.compensation),
    };
  },
  // 向上取整至吉利尾数（.66 / .68 / .86 / .88），同时避开个位含 4 的金额（x4 -> x6）
  toLuckyTotalCents(rawCents, maxCapCents = 12888) {
    const raw = Math.max(0, Math.round(Number(rawCents || 0)));
    const cap = Math.max(raw, Math.round(Number(maxCapCents || 12888)));
    const luckyDecs = [66, 68, 86, 88];
    const startYuan = Math.floor(raw / 100);
    const maxYuan = Math.floor(cap / 100);
    for (let y = startYuan; y <= maxYuan; y++) {
      if (y % 10 === 4) continue;
      for (const dec of luckyDecs) {
        const cand = y * 100 + dec;
        if (cand >= raw && cand <= cap) return cand;
      }
    }
    return cap;
  },
};

/**
 * 确定性 4 位十六进制防伪暗码计算（#27-XXXX）
 * 输入：总金额（分）、她的昵称、老板名称、盐值
 */
window.computeAntiTamperCode = function computeAntiTamperCode(
  totalCents,
  herName = window.CONFIG.defaultHerName,
  myName = window.CONFIG.myName,
  salt = window.CONFIG.secretSalt
) {
  const payload = `${Math.round(Number(totalCents || 0))}|${String(herName).trim()}|${String(myName).trim()}|${salt}`;
  let h1 = 0x811c9dc5 >>> 0;
  let h2 = 0x9e3779b9 >>> 0;
  for (let i = 0; i < payload.length; i++) {
    const ch = payload.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i * 31), 0x85ebca6b) >>> 0;
  }
  const mixed = ((h1 ^ (h2 >>> 13) ^ (h1 >>> 16)) >>> 0) & 0xffff;
  return `#27-${mixed.toString(16).toUpperCase().padStart(4, '0')}`;
};

window.getBossAvatarSrc = function getBossAvatarSrc(mood = 'smug') {
  if (window.CONFIG.bossAvatarUrl && String(window.CONFIG.bossAvatarUrl).trim()) {
    return window.CONFIG.bossAvatarUrl.trim();
  }
  return window.CONFIG.bossAvatars[mood] || window.CONFIG.bossAvatars.smug;
};

/* ---------- 全局安全震动反馈（iOS 微信无 vibrate API 时自动忽略） ---------- */
window.haptic = function haptic(pattern = 18) {
  try {
    if (navigator && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch (_) {
    // iOS WKWebView 不支持 vibrate，已同步配 CSS 抖动代偿
  }
};

/* ---------- 全局 HTML 转义，防止昵称含特殊字符破坏 DOM ---------- */
window.escapeHtml = function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

/* ---------- 本地存储封装 ---------- */
window.Store = {
  saveNickname(name) {
    try {
      localStorage.setItem(window.CONFIG.storageKeys.nickname, String(name || '').trim());
    } catch (_) {}
  },
  loadNickname() {
    try {
      return (localStorage.getItem(window.CONFIG.storageKeys.nickname) || '').trim();
    } catch (_) {
      return '';
    }
  },
  saveLockedReceipt(receiptObj) {
    try {
      // 防重刷硬保护：一旦锁定首份凭证，永不覆盖（防止 ?fresh=1 等绕过）
      if (this.loadLockedReceipt()) return;
      localStorage.setItem(window.CONFIG.storageKeys.lockedReceipt, JSON.stringify(receiptObj));
    } catch (_) {}
  },
  loadLockedReceipt() {
    try {
      const raw = localStorage.getItem(window.CONFIG.storageKeys.lockedReceipt);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.totalCents !== 'number') return null;
      return parsed;
    } catch (_) {
      return null;
    }
  },
};

/* ---------- 全局实时埋点状态字典（驱动日志与小票 100% 联动） ---------- */
window.createFreshGameState = function createFreshGameState(isReplayMode = false) {
  const savedName = window.Store.loadNickname();
  const budget = window.MoneyUtil.getBudgetCents();
  return {
    herName: savedName || window.CONFIG.defaultHerName,
    watchDurationSec: 0,
    firstViolationSec: null,
    violationCount: 0,
    isHonestBranch: false,
    filesOpened: [],
    machineDamagePct: 0,
    hackInputAmount: '',
    bossHitCount: 0,
    bossKnockoutCount: 0,
    bombHitCount: 0,
    caughtCount: 0,
    bsodDodged: false,
    luckPoints: 0,
    slotCents: 0,
    grabCents: 0,
    compCents: budget.comp,
    grabAttempts: 1,
    retryPenaltyCents: 0,
    luckyAdjustCents: 0,
    totalCents: 0,
    receiptCode: '',
    timestamp: '',
    isReplayMode: Boolean(isReplayMode),
  };
};

window.gameState = window.createFreshGameState(false);

/* ---------- 轻量 Toast 提示 ---------- */
let _toastTimer = null;
window.showToast = function showToast(msg, duration = 2200) {
  const el = document.getElementById('global-toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  if (_toastTimer) clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => {
    el.classList.remove('show');
  }, duration);
};
