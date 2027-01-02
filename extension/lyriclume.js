// QQLyrics v3 — Spotify 全屏歌词 + QQ 翻译 + 逐字染色
// 依赖：本地代理 http://127.0.0.1:18787
(function QQlyrics() {
  'use strict';

  if (typeof Spicetify === 'undefined' || !Spicetify.Player) {
    setTimeout(QQlyrics, 500);
    return;
  }
  if (window.__qqLyricsLoaded) return;
  window.__qqLyricsLoaded = true;

  const PROXY = 'http://127.0.0.1:18787';
  const LS_KEY = 'qql.settings.v3';
  const CACHE_PREFIX = 'qql.lyric4.';

  /* ---------- 目标语言 ---------- */
  const LANGS = [
    ['zh', '中'], ['en', 'EN'], ['ja', '日'], ['ko', '한'], ['ru', 'РУ'], ['es', 'ES'], ['fr', 'FR'], ['ar', 'عر'],
  ];

  function osLang() {
    let s = '';
    try { s = String((navigator.languages && navigator.languages[0]) || navigator.language || '').toLowerCase(); } catch (e) {}
    if (s.startsWith('zh')) return 'zh';
    if (s.startsWith('ja')) return 'ja';
    if (s.startsWith('ko')) return 'ko';
    if (s.startsWith('ru')) return 'ru';
    if (s.startsWith('es')) return 'es';
    if (s.startsWith('fr')) return 'fr';
    if (s.startsWith('ar')) return 'ar';
    return 'en';
  }

  function detectTargetLang() {
    if (settings.targetLang && settings.targetLang !== 'auto') return settings.targetLang;
    let loc = '';
    try { loc = (Spicetify.Platform.Session && Spicetify.Platform.Session.locale) || ''; } catch (e) {}
    if (!loc) { try { loc = navigator.language || ''; } catch (e) {} }
    const s = String(loc).toLowerCase();
    if (s.startsWith('zh')) return 'zh';
    if (s.startsWith('ja')) return 'ja';
    if (s.startsWith('ko')) return 'ko';
    if (s.startsWith('ru')) return 'ru';
    if (s.startsWith('es')) return 'es';
    if (s.startsWith('fr')) return 'fr';
    if (s.startsWith('ar')) return 'ar';
    return 'en';
  }

  function langLabel(code) {
    const hit = LANGS.find(x => x[0] === code);
    return hit ? hit[1] : code.toUpperCase();
  }

  /* ---------- 歌词缓存管理 ----------
   * localStorage 只有 5~10MB，一首歌大约 10~25KB，
   * 所以：限制条数（LRU）+ 30 天过期 + 配额满了自动清理。 */
  const CACHE_MAX = 240;
  const CACHE_TTL = 30 * 24 * 3600 * 1000;

  function cacheKeys() {
    const out = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.indexOf('qql.lyric') === 0) out.push(k);
    }
    return out;
  }

  function cacheGet(uri) {
    try {
      const raw = localStorage.getItem(CACHE_PREFIX + uri);
      if (!raw) return null;
      const o = JSON.parse(raw);
      if (o && o.savedAt && Date.now() - o.savedAt > CACHE_TTL) {
        localStorage.removeItem(CACHE_PREFIX + uri);
        return null;
      }
      return o;
    } catch (e) {
      return null;
    }
  }

  function cacheHas(uri) {
    return !!localStorage.getItem(CACHE_PREFIX + uri);
  }

  /** 清掉 v1 老缓存 + 过期条目；dropCount > 0 时再按时间删掉最旧的一批 */
  function cacheSweep(dropCount) {
    const now = Date.now();
    const alive = [];
    for (const k of cacheKeys()) {
      if (k.indexOf(CACHE_PREFIX) !== 0) {     // qql.lyric.* 旧版本，直接删
        localStorage.removeItem(k);
        continue;
      }
      let t = 0;
      try { t = (JSON.parse(localStorage.getItem(k)) || {}).savedAt || 0; } catch (e) {}
      if (t && now - t > CACHE_TTL) { localStorage.removeItem(k); continue; }
      alive.push({ k, t });
    }
    const need = alive.length - CACHE_MAX + (dropCount || 0);
    if (need > 0) {
      alive.sort((a, b) => a.t - b.t);
      for (let i = 0; i < need && i < alive.length; i++) localStorage.removeItem(alive[i].k);
    }
  }

  function cacheSet(uri, obj) {
    const payload = JSON.stringify({
      savedAt: Date.now(),
      lines: obj.lines,
      source: obj.source,
      hasTrans: !!obj.hasTrans,
      srcLang: obj.srcLang || '',
    });
    try {
      localStorage.setItem(CACHE_PREFIX + uri, payload);
    } catch (e) {
      // 配额满了：清掉最旧的一半再试一次
      try {
        cacheSweep(Math.ceil(CACHE_MAX / 2));
        localStorage.setItem(CACHE_PREFIX + uri, payload);
      } catch (e2) { return; }
    }
    if (cacheKeys().length > CACHE_MAX) cacheSweep(0);
  }

  const PRESETS = [
    ['#c8ff4d', '#4dd0ff'],
    ['#ffb15a', '#ff5f8f'],
    ['#ff9ecb', '#a78bfa'],
    ['#00ffa3', '#00c2ff'],
    ['#ffe066', '#ff6b35'],
    ['#9be7ff', '#3d5afe'],
    ['#ff2e88', '#00e5ff'],
    ['#ffffff', '#ff8fb1'],
    ['#39ff14', '#ffe600'],
  ];

  const settings = Object.assign(
    { showTrans: true, targetLang: 'auto', colors: PRESETS[0].slice(), offset: 0, colorIndex: 0 },
    JSON.parse(localStorage.getItem(LS_KEY) || '{}')
  );
  if (!settings.targetLang) {
    settings.targetLang = osLang();
    try { localStorage.setItem(LS_KEY, JSON.stringify(settings)); } catch (e) {}
  }
  const saveSettings = () => localStorage.setItem(LS_KEY, JSON.stringify(settings));

  const css = "\n  /* 播放栏入口：扁平长椭圆「译光」 */\n  .qql-pillbar {\n    position: fixed; left: 220px; top: 50%;\n    height: 31px; padding: 0 16px; margin: 0; gap: 0;\n    border-radius: 16px; border: 1.5px solid rgba(30,215,96,.85);\n    background: #121214; color: #1ed760;\n    font-family: inherit; font-size: 15px; font-weight: 700; letter-spacing: .5px;\n    display: inline-flex; align-items: center; justify-content: center;\n    cursor: pointer; white-space: nowrap; z-index: 4;\n    -webkit-app-region: no-drag;\n    transition: background .18s, transform .18s, border-color .18s;\n  }\n  .qql-pillbar:hover { background: rgba(30,215,96,.16); border-color: #1ed760; transform: scale(1.03); }\n\n  .qql-root {\n    position: fixed !important; inset: 0 !important; z-index: 9999 !important;\n    display: none; background: #07080a !important; color: #fff !important;\n    font-family: \"Segoe UI\",\"PingFang SC\",\"Microsoft YaHei\",system-ui,sans-serif !important;\n    overflow: hidden; user-select: none;\n  }\n  .qql-root.qql-open { display: block !important; }\n  .qql-root * { box-sizing: border-box; }\n\n  .qql-bg {\n    position: absolute; inset: -25%; z-index: 0;\n    background-size: cover; background-position: center;\n    filter: blur(72px) saturate(1.9) brightness(.62);\n    transform: scale(1.15);\n  }\n  .qql-scrim { position: absolute; inset: 0; z-index: 1; background: rgba(0,0,0,.16); }\n\n  .qql-collapse {\n    position: absolute; left: 24px; top: 50px; z-index: 8;\n    width: 56px; height: 56px; border-radius: 50%; border: none;\n    background: #ffffff12; color: #e2e2e2; cursor: pointer;\n    display: grid; place-items: center;\n    transition: background .2s; -webkit-app-region: no-drag;\n  }\n  .qql-collapse:hover { background: #ffffff26; }\n\n  .qql-trans {\n    position: absolute; right: 190px; top: 21px; z-index: 8;\n    width: 52px; height: 52px; border-radius: 50%; border: none;\n    background: #ffffff14; color: #b9b9b9; font-size: 17px; font-weight: 700;\n    cursor: pointer; display: grid; place-items: center; font-family: inherit;\n    transition: background .2s, color .2s; -webkit-app-region: no-drag;\n  }\n  .qql-trans:hover { background: #ffffff26; }\n  .qql-trans.qql-on { background: #1ed760; color: #06240f; }\n\n  .qql-colors {\n    position: absolute; right: 40px; top: 118px; z-index: 8;\n    display: grid; grid-template-columns: repeat(3, 42px); grid-auto-rows: 42px; gap: 14px;\n    -webkit-app-region: no-drag;\n  }\n  .qql-color {\n    width: 42px; height: 42px; border-radius: 50%; border: 3px solid transparent;\n    cursor: pointer; padding: 0; transition: transform .15s, border-color .15s;\n  }\n  .qql-color:hover { transform: scale(1.1); }\n  .qql-color.qql-on { border-color: #fff; }\n\n  .qql-head {\n    position: absolute; left: 24px; top: 140px; z-index: 4;\n    display: flex; align-items: flex-start; gap: 18px;\n    transition: top .45s, left .45s;\n  }\n  .qql-art {\n    width: 155px; height: 155px; border-radius: 8px; flex: none; cursor: pointer;\n    background: linear-gradient(135deg,#2f6b3f,#7ee08a 60%,#f3f7a3);\n    background-size: cover; background-position: center;\n    box-shadow: 0 10px 34px #0009;\n    transition: width .45s cubic-bezier(.25,.85,.25,1),\n                height .45s cubic-bezier(.25,.85,.25,1),\n                border-radius .45s, box-shadow .45s;\n  }\n  .qql-meta { min-width: 0; padding-top: 4px; transition: opacity .28s; }\n  .qql-title { font-size: 20px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 170px; }\n  .qql-sub { font-size: 14.5px; color: #a2a2a2; margin-top: 6px; max-width: 170px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n\n  .qql-root.qql-exp .qql-head { left: 16%; top: 24%; }\n  .qql-root.qql-exp .qql-art {\n    width: min(420px, 26vw); height: min(420px, 26vw); border-radius: 10px;\n    box-shadow: 0 30px 80px #000c;\n  }\n  .qql-root.qql-exp .qql-meta { opacity: 0; pointer-events: none; }\n\n  .qql-body {\n    position: absolute; z-index: 3; overflow: hidden; cursor: grab;\n    left: 0; right: 0; top: 12.5%; bottom: 16%;\n    transition: left .45s cubic-bezier(.25,.85,.25,1), right .45s cubic-bezier(.25,.85,.25,1),\n                top .45s, bottom .45s;\n    -webkit-mask-image: linear-gradient(to bottom, transparent 0, #000 10%, #000 90%, transparent 100%);\n            mask-image: linear-gradient(to bottom, transparent 0, #000 10%, #000 90%, transparent 100%);\n  }\n  .qql-body.qql-drag { cursor: grabbing; }\n  .qql-root.qql-exp .qql-body { left: 50.6%; right: 13.4%; top: 14.6%; bottom: 16.5%; }\n  .qql-stage { height: 100%; transition: transform .45s cubic-bezier(.25,.85,.25,1); transform-origin: center center; }\n  .qql-root.qql-exp .qql-stage { transform: scale(.9); }\n  .qql-track { transition: transform .55s cubic-bezier(.25,.85,.25,1); }\n\n  .qql-line { padding: 10px 0; cursor: pointer; }\n  .qql-row { text-align: center; line-height: 0; }\n  .qql-row-t { margin-top: 9px; }\n  .qql-o, .qql-t { position: relative; display: inline-block; white-space: pre; }\n  .qql-o {\n    font-size: 26px; font-weight: 700; color: #ffffff; line-height: 1.45;\n    transition: font-size .3s cubic-bezier(.25,.85,.25,1), color .3s;\n  }\n  .qql-line.qql-past .qql-o { color: #e0e0e0; }\n  .qql-line.qql-now .qql-o { font-size: 34px; color: #ffffff; }\n  .qql-t {\n    font-size: 20px; font-weight: 500; color: #e6e6e6; line-height: 1.45;\n  }\n  .qql-line.qql-now .qql-t { color: #ffffff; }\n  .qql-line.qql-hasnot .qql-t { display: none; }\n  body:not(.qql-trans-on) .qql-t { display: none; }\n\n  .qql-fill {\n    position: absolute; inset: 0; pointer-events: none;\n    background-image: var(--qql-grad);\n    -webkit-background-clip: text; background-clip: text; color: transparent;\n    clip-path: inset(-35% calc(100% - var(--qql-x, 0px)) -35% 0);\n  }\n  .qql-line.qql-past .qql-fill { opacity: .45; }\n\n  .qql-tip {\n    position: absolute; left: 100%; top: 50%; margin-left: 14px;\n    transform: translateY(-50%);\n    display: flex; align-items: center; gap: 8px;\n    font-size: 12px; font-weight: 600; color: #9a9a9a; background: #ffffff10;\n    padding: 4px 10px 4px 4px; border-radius: 14px; opacity: 0; pointer-events: none;\n    transition: opacity .15s; white-space: nowrap;\n  }\n  .qql-line:hover .qql-tip { opacity: 1; }\n  .qql-jump {\n    pointer-events: auto; width: 24px; height: 24px; border-radius: 50%;\n    border: none; padding: 0; background: #ffffff24; color: #e8e8e8;\n    font-size: 10px; line-height: 1; display: grid; place-items: center;\n    cursor: pointer; transition: background .15s, color .15s;\n  }\n  .qql-jump:hover { background: #1ed760; color: #06240f; }\n\n  .qql-prog {\n    position: absolute; z-index: 6; left: 16%; right: 13.4%; bottom: 94px;\n    display: flex; align-items: center; gap: 14px;\n  }\n  .qql-time { font-size: 12px; color: #a2a2a2; font-variant-numeric: tabular-nums; min-width: 42px; }\n  .qql-time.qql-dur { text-align: right; }\n  .qql-bar { flex: 1; height: 5px; background: #ffffff30; border-radius: 3px; position: relative; cursor: pointer; }\n  .qql-bar > i { position: absolute; left: 0; top: 0; bottom: 0; width: 0%; background: #fff; border-radius: 3px; }\n  .qql-bar::after { content: \"\"; position: absolute; inset: -9px 0; }\n  .qql-bar > b {\n    position: absolute; top: 50%; left: 0; width: 14px; height: 14px;\n    margin: -7px 0 0 -7px; border-radius: 50%; background: #fff;\n    box-shadow: 0 2px 8px #000a; opacity: 0; transition: opacity .12s;\n    pointer-events: none;\n  }\n  .qql-prog:hover .qql-bar > b, .qql-bar.qql-scrub > b { opacity: 1; }\n\n  .qql-ctrls {\n    position: absolute; z-index: 6; left: 0; right: 0; bottom: 16px;\n    display: flex; align-items: center; justify-content: center; gap: 40px;\n  }\n  .qql-ctrls button {\n    background: none; border: none; cursor: pointer; color: #e0e0e0;\n    padding: 8px; border-radius: 50%; line-height: 0;\n    transition: color .15s, background .15s, transform .15s; -webkit-app-region: no-drag;\n  }\n  .qql-ctrls button:hover { color: #fff; background: #ffffff16; }\n  .qql-ctrls button > svg { pointer-events: none; }   /* 点击永远落在 button 上 */\n  .qql-ctrls button:active { transform: scale(.93); }\n  .qql-ctrls .qql-play {\n    width: 64px; height: 64px; border-radius: 50%; background: #fff; color: #000;\n    display: grid; place-items: center;\n  }\n  .qql-ctrls .qql-on { color: #1ed760; }\n\n  .qql-volpop {\n    position: absolute; z-index: 20;\n    width: 62px; padding: 16px 0 12px; border-radius: 12px;\n    background: #1c1c1e; box-shadow: 0 16px 44px #000b;\n    display: none; flex-direction: column; align-items: center; gap: 10px;\n  }\n  .qql-volpop.qql-show { display: flex; }\n  .qql-volpop::after {\n    content: \"\"; position: absolute; bottom: -7px; left: 50%; margin-left: -7px;\n    width: 14px; height: 14px; background: #1c1c1e; transform: rotate(45deg);\n  }\n  .qql-voltrack {\n    position: relative; width: 6px; height: 150px; border-radius: 3px;\n    background: #ffffff2e; cursor: pointer;\n  }\n  .qql-voltrack > i {\n    position: absolute; left: 0; right: 0; bottom: 0; height: 70%;\n    background: #fff; border-radius: 3px;\n  }\n  .qql-voltrack > b {\n    position: absolute; left: 50%; width: 12px; height: 12px; margin-left: -6px;\n    border-radius: 50%; background: #fff; box-shadow: 0 1px 6px #000a; bottom: 70%; margin-bottom: -6px;\n  }\n  .qql-volnum { font-size: 12px; color: #d0d0d0; font-variant-numeric: tabular-nums; }\n  .qql-volico { color: #8f8f8f; line-height: 0; }\n\n  .qql-msg { text-align: center; color: #8a8a8a; font-size: 13px; line-height: 1.9; padding: 60px 20px; }\n  \n/* ---------- 右上角浮动按钮 ---------- */\n.qql-fab {\n  position: fixed;\n  width: 32px;\n  height: 32px;\n  border-radius: 50%;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  padding: 0;\n  background: rgba(0, 0, 0, .62);\n  border: 1px solid rgba(255, 255, 255, .16);\n  color: #fff;\n  cursor: pointer;\n  z-index: 2147482000;\n  opacity: 0;\n  transition: opacity .2s ease, background .15s ease, border-color .15s ease, transform .15s ease;\n  backdrop-filter: blur(8px);\n  -webkit-backdrop-filter: blur(8px);\n}\n.qql-fab svg { width: 22px; height: 22px; display: block; pointer-events: none; }\n.qql-fab:hover {\n  background: rgba(30, 215, 96, .92);\n  border-color: rgba(30, 215, 96, 1);\n  color: #0b0b0c;\n  transform: scale(1.08);\n}\n.qql-fab:active { transform: scale(.96); }\n/* 点了但找不到目标：抖一下提示 */\n@keyframes qql-fab-shake {\n  0%, 100% { transform: translateX(0); }\n  20% { transform: translateX(-3px); }\n  40% { transform: translateX(3px); }\n  60% { transform: translateX(-2px); }\n  80% { transform: translateX(2px); }\n}\n.qql-fab.qql-fab-nope {\n  border-color: rgba(255, 90, 90, .95) !important;\n  color: #ff6b6b !important;\n  animation: qql-fab-shake .42s ease;\n}\n/* ---------- 语言按钮 ---------- */\n.qql-lang {\n  position: absolute;\n  top: 362px;\n  right: 45px;\n  width: 42px;\n  height: 42px;\n  padding: 0;\n  border-radius: 50%;\n  border: none;\n  background: #1ed760;\n  color: #06240f;\n  font-size: 12px;\n  font-weight: 700;\n  cursor: pointer;\n  z-index: 8;\n  font-family: inherit;\n  -webkit-app-region: no-drag;\n  transition: background .15s ease, transform .15s ease;\n}\n.qql-lang:hover {\n  background: rgba(30, 215, 96, .9);\n  border-color: rgba(30, 215, 96, 1);\n  color: #0b0b0c;\n  transform: scale(1.05);\n}\n\n/* 阿拉伯语：译文行右对齐并从右往左 */\nbody.qql-rtl .qql-line .qql-t {\n  direction: rtl;\n  text-align: right;\n  unicode-bidi: plaintext;\n}\n/* ---------- 语言下拉 ---------- */\n.qql-langmenu {\n  position: absolute;\n  z-index: 9;\n  pointer-events: none;   /* 容器本身不吃点击，否则会盖住下面的按钮 */\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  padding-top: 50px;\n}\n.qql-langitem {\n  pointer-events: auto;\n  width: 42px;\n  height: 42px;\n  border-radius: 50%;\n  border: none;\n  padding: 0;\n  background: #000;\n  color: #fff;\n  font-size: 12px;\n  font-weight: 700;\n  font-family: inherit;\n  cursor: pointer;\n  display: grid;\n  place-items: center;\n  -webkit-app-region: no-drag;\n  transition: background .15s ease, color .15s ease;\n}\n.qql-langitem:hover,\n.qql-langitem.qql-on {\n  background: #1ed760;\n  color: #06240f;\n}\n\n/* ---------- 「译」按钮的交叉溶解 ---------- */\n.qql-trans { position: absolute; }\n.qql-trans-t { transition: opacity .18s ease; }\n.qql-trans-abs {\n  position: absolute;\n  inset: 0;\n  display: grid;\n  place-items: center;\n}\n/* 「译」不可用（目标语言 = 原文） */\n.qql-trans.qql-na {\n  background: rgba(255, 255, 255, .07) !important;\n  color: #5f5f5f !important;\n  cursor: default;\n  pointer-events: none;\n}";

  const styleEl = document.createElement('style');
  styleEl.textContent = css;
  document.head.appendChild(styleEl);

  const ICON = {
    collapse: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4v5H4"/><path d="M15 20v-5h5"/></svg>',
    play: '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><rect x="7" y="5" width="3.8" height="14" rx="1"/><rect x="13.2" y="5" width="3.8" height="14" rx="1"/></svg>',
    prev: '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><rect x="4.6" y="5" width="2.8" height="14" rx="1"/><path d="M19.4 5v14L8.6 12z"/></svg>',
    next: '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><rect x="16.6" y="5" width="2.8" height="14" rx="1"/><path d="M4.6 5v14l10.8-7z"/></svg>',
    shuffle: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5"/><path d="M4 20L21 3"/><path d="M21 16v5h-5"/><path d="M15 15l6 6"/><path d="M4 4l5 5"/></svg>',
    listloop: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2l4 4-4 4"/><path d="M3 11V9a4 4 0 014-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a4 4 0 01-4 4H3"/></svg>',
    vol: '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M4 9h3.5L13 4v16l-5.5-5H4z"/></svg>',
  };

  const APP_NAME = 'LL';
  const APP_TITLE = 'LyricLume';

  const root = document.createElement('div');
  root.className = 'qql-root';
  root.innerHTML = `
    <div class="qql-bg"></div>
    <div class="qql-scrim"></div>

    <button class="qql-collapse" title="收起歌词（Esc）">${ICON.collapse}</button>
    <button class="qql-trans" title="显示/隐藏翻译">译</button>
    <button class="qql-lang" title="切换翻译语言">中</button>

    <div class="qql-colors"></div>

    <div class="qql-head">
      <div class="qql-art" title="点一下放大封面"></div>
      <div class="qql-meta">
        <div class="qql-title">—</div>
        <div class="qql-sub">—</div>
      </div>
    </div>

    <div class="qql-body"><div class="qql-stage"><div class="qql-track"></div></div></div>

    <div class="qql-prog">
      <span class="qql-time qql-cur">0:00</span>
      <div class="qql-bar"><i></i><b></b></div>
      <span class="qql-time qql-dur">0:00</span>
    </div>

    <div class="qql-ctrls">
      <button class="qql-mode" title="播放顺序">${ICON.listloop}</button>
      <button class="qql-bprev" title="上一首">${ICON.prev}</button>
      <button class="qql-play" title="播放/暂停">${ICON.pause}</button>
      <button class="qql-bnext" title="下一首">${ICON.next}</button>
      <button class="qql-volbtn" title="音量">${ICON.vol}</button>
    </div>

    <div class="qql-volpop">
      <div class="qql-voltrack"><i></i><b></b></div>
      <div class="qql-volnum">70%</div>
      <div class="qql-volico">${ICON.vol}</div>
    </div>
  `;

  document.body.appendChild(root);

  /* ================= 入口按钮：只保留播放栏一个 ================= */
  let barPill = null;

  function makeEntry() {
    const b = document.createElement('button');
    b.className = 'qql-pillbar';
    b.title = `打开 ${APP_TITLE}（Ctrl+Shift+L）`;
    b.textContent = APP_NAME;
    b.addEventListener('click', e => {
      e.stopPropagation();
      open(b);
    });
    return b;
  }

  /** 按钮紧跟在「歌名 + 勾选」后面，垂直居中 */
  function injectBarEntry() {
    const left = document.querySelector('.main-nowPlayingBar-left');
    if (!left) return;

    let hasTrack = false;
    try { hasTrack = !!(Spicetify.Player.data && Spicetify.Player.data.item); } catch (e) {}
    if (!hasTrack) {
      if (barPill) barPill.style.display = 'none';
      return;
    }

    // 挂到 body 上，绝不插进播放栏的 React 子树（插进去会让播放栏不更新）
    if (!barPill) barPill = makeEntry();
    if (barPill.parentElement !== document.body) document.body.appendChild(barPill);

    // 锚点：正在播放组件的最后一个子元素（通常是勾选按钮）
    const widget = left.querySelector('[data-testid="now-playing-widget-v2"]');
    const kids = widget ? [...widget.children] : [];
    const anchor = kids.length ? kids[kids.length - 1] : null;
    if (anchor) {
      const ar = anchor.getBoundingClientRect();
      barPill.style.left = Math.round(ar.right + 12) + 'px';
      barPill.style.top = Math.round(ar.top + ar.height / 2 - 15) + 'px';
    }
    barPill.style.display = '';
  }

  setInterval(injectBarEntry, 1500);
  setInterval(updateFabs, 300);   // 右上角浮动按钮的位置与显隐
  try { cacheSweep(0); } catch (e) {}   // 启动时清旧版本缓存 + 过期条目
  injectBarEntry();

  const $ = s => root.querySelector(s);
  const bodyEl = $('.qql-body');
  const stageEl = $('.qql-stage');
  const trackEl = $('.qql-track');
  const titleEl = $('.qql-title');
  const subEl = $('.qql-sub');
  const artEl = $('.qql-art');
  const bgEl = $('.qql-bg');
  const barEl = $('.qql-bar');
  const barFill = $('.qql-bar > i');
  const barKnob = $('.qql-bar > b');
  let scrubbing = false;
  const curEl = $('.qql-cur');
  const durEl = $('.qql-dur');
  const playBtn = $('.qql-play');
  const modeBtn = $('.qql-mode');

  /* ================= 颜色 ================= */
  const colorsWrap = $('.qql-colors');
  PRESETS.forEach((p, i) => {
    const b = document.createElement('button');
    b.className = 'qql-color';
    b.style.background = `linear-gradient(135deg, ${p[0]}, ${p[1]})`;
    b.addEventListener('click', () => {
      settings.colors = p.slice();
      settings.colorIndex = i;
      saveSettings();
      applySettings();
    });
    colorsWrap.appendChild(b);
  });

  function sameAsSource() {
    if (!current) return false;
    const src = current.srcLang || '';
    return !!src && src === detectTargetLang();
  }

  function syncTransAvailability() {
    const btn = document.querySelector('.qql-trans');
    if (!btn) return;
    const na = sameAsSource();
    btn.classList.toggle('qql-na', na);
    if (na) {
      btn.classList.remove('qql-on');
      document.body.classList.remove('qql-trans-on');
    } else {
      if (settings.showTrans) btn.classList.add('qql-on');
      document.body.classList.toggle('qql-trans-on', !!settings.showTrans);
    }
  }

  function applySettings() {
    document.documentElement.style.setProperty('--qql-grad', `linear-gradient(90deg, ${settings.colors.join(',')})`);
    document.body.classList.toggle('qql-trans-on', settings.showTrans);
    $('.qql-trans').classList.toggle('qql-on', settings.showTrans);
    [...colorsWrap.children].forEach((el, i) => el.classList.toggle('qql-on', i === settings.colorIndex));
    try { syncTransAvailability(); } catch (e) {}
  }
  applySettings();

  /* ================= 工具 ================= */
  const fmt = ms => {
    const s = Math.max(0, Math.floor(ms / 1000));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };
  const fmtTip = ms => {
    const s = Math.max(0, Math.floor(ms / 1000));
    return `${Math.floor(s / 60)}'${String(s % 60).padStart(2, '0')}''`;
  };
  const getImage = m => m && (m.image_url || m.image_xlarge_url || m.image_large_url || m.image_small_url || '');

  /* ================= 数据 ================= */
  var current = null;
  var rendered = null;

  const MSG = {
    zh: { loading: '正在加载歌词…', fail: '无法加载歌词', idle: '未在播放' },
    en: { loading: 'Loading lyrics…', fail: 'Could not load lyrics', idle: 'Nothing is playing' },
    ja: { loading: '歌詞を読み込み中…', fail: '歌詞を読み込めません', idle: '再生中ではありません' },
    ko: { loading: '가사를 불러오는 중…', fail: '가사를 불러올 수 없습니다', idle: '재생 중이 아닙니다' },
    ru: { loading: 'Загрузка текста…', fail: 'Не удалось загрузить текст', idle: 'Ничего не играет' },
    es: { loading: 'Cargando letra…', fail: 'No se pudo cargar la letra', idle: 'No se está reproduciendo nada' },
    fr: { loading: 'Chargement des paroles…', fail: 'Impossible de charger les paroles', idle: 'Aucune lecture en cours' },
    ar: { loading: 'جارٍ تحميل الكلمات…', fail: 'تعذّر تحميل الكلمات', idle: 'لا شيء قيد التشغيل' },
  };

  function tr2(key) {
    let code = 'en';
    try { code = detectTargetLang(); } catch (e) {}
    return (MSG[code] || MSG.en)[key] || MSG.en[key];
  }

  function setMsg(text) {
    trackEl.innerHTML = `<div class="qql-msg">${text}</div>`;
    rendered = null;
  }

  /** 代理可能刚被拉起，前几次请求失败就重试 */
  async function fetchRetry(url, tries = 4, gap = 1200) {
    let lastErr;
    for (let i = 0; i < tries; i++) {
      try {
        const r = await fetch(url);
        if (r.ok) return r;
        lastErr = new Error('HTTP ' + r.status);
      } catch (e) { lastErr = e; }
      if (i < tries - 1) await new Promise(res => setTimeout(res, gap));
    }
    throw lastErr;
  }

  /* ---------- Spotify 自带歌词（不依赖爬取） ---------- */

  function guessLang(texts) {
    const s = (texts || []).join(' ');
    if (/[\u0600-\u06FF]/.test(s)) return 'ar';
    if (/[\u0400-\u04FF]/.test(s)) return 'ru';
    if (/[\uAC00-\uD7AF]/.test(s)) return 'ko';
    if (/[\u3040-\u30FF]/.test(s)) return 'ja';
    if (/[\u4E00-\u9FFF]/.test(s)) return 'zh';
    return 'en';
  }

  /** Spotify 的行（整行时间）→ 我们需要的逐字 token */
  function spotifyLinesToData(spl) {
    const out = [];
    for (let i = 0; i < spl.length; i++) {
      const cur = spl[i];
      const nextT = i + 1 < spl.length ? spl[i + 1].t : cur.t + Math.max(1200, cur.text.length * 320);
      const chars = Array.from(cur.text);
      const span = Math.max(300, nextT - cur.t);
      const per = span / Math.max(1, chars.length);
      out.push({
        t: cur.t,
        dur: span,
        tokens: chars.map((ch, k) => ({ w: ch, t: Math.round(cur.t + k * per), d: Math.round(per) })),
        tr: '',
      });
    }
    return out;
  }

  async function translateViaProxy(texts, to) {
    const res = await fetch(PROXY + '/translate?to=' + encodeURIComponent(to), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lines: texts }),
    });
    const j = await res.json();
    return (j && j.texts) || [];
  }

  let loadSeq = 0;

  async function fetchSpotifyOriginalLyrics(uri) {
    const id = String(uri || '').split(':')[2];
    if (!id || !Spicetify.CosmosAsync) return null;
    const r = await Spicetify.CosmosAsync.get(
      'https://spclient.wg.spotify.com/color-lyrics/v2/track/' + id + '?format=json&market=from_token'
    );
    const raw = (r && r.lyrics && r.lyrics.lines) || [];
    const spl = raw
      .map(l => ({ t: Number(l.startTimeMs) || 0, text: String(l.words || '').trim() }))
      .filter(x => x.text);
    if (spl.length < 3) return null;

    const lines = spotifyLinesToData(spl);
    const srcLang = guessLang(spl.map(x => x.text));
    return { lines, spl, uri, source: 'spotify', hasTrans: false, srcLang };
  }

  async function loadForTrack(item) {
    if (!opened || !item) return;
    const seq = ++loadSeq;
    const uri = item.uri;
    const meta = item.metadata || {};
    const title = meta.title || '';
    const artist = meta.artist_name || '';
    const durationMs = Spicetify.Player.getDuration ? Spicetify.Player.getDuration() : 0;
    const targetLang = detectTargetLang();
    const cacheKey = targetLang + ':' + uri;

    titleEl.textContent = title || '—';
    subEl.textContent = artist || '—';

    const img = getImage(meta);
    if (img) {
      artEl.style.backgroundImage = `url("${img}")`;
      bgEl.style.backgroundImage = `url("${img}")`;
    }

    if (!title) { setMsg(tr2('idle')); return; }

    const cached = cacheGet(cacheKey);
    if (cached) {
      try {
        const c = (typeof cached === 'string') ? JSON.parse(cached) : cached;
        const nrm0 = s => (s || '').replace(/\s+/g, '').toLowerCase();
        const tN0 = nrm0(title);
        const usable0 = (c.lines || []).filter(ln => {
          const txt = nrm0((ln.tokens || []).map(t => t.w).join(''));
          if (!txt) return false;
          if (tN0.length >= 1 && txt.startsWith(tN0) && txt.length > tN0.length + 4) return false;
          return true;
        });
        if (usable0.length >= 2) {
          const srcLang0 = c.srcLang || guessLang((c.lines || []).map(ln => (ln.tokens || []).map(t => t.w).join('')));
          const same0 = !!srcLang0 && srcLang0 === targetLang;
          const lines0 = same0 ? c.lines.map(l => Object.assign({}, l, { tr: '' })) : c.lines;
          current = Object.assign({}, c, { uri, srcLang: srcLang0, lines: lines0, hasTrans: same0 ? false : !!c.hasTrans });
          buildLyrics();
          return;
        }
        localStorage.removeItem(CACHE_PREFIX + cacheKey);   // 坏缓存，丢掉重取
      } catch (e) {
        localStorage.removeItem(CACHE_PREFIX + cacheKey);
      }
    }

    setMsg(tr2('loading'));
    try {
      // 1) 先用 Spotify 自带歌词（不爬取、不会匹配错歌），拿到原文立刻先上屏
      let spOrig = null;
      try { spOrig = await fetchSpotifyOriginalLyrics(uri); } catch (e) { spOrig = null; }
      if (seq !== loadSeq || !opened) return;

      if (spOrig && spOrig.lines.length >= 3) {
        const same = !!spOrig.srcLang && spOrig.srcLang === targetLang;
        current = {
          lines: spOrig.lines,
          uri,
          source: 'spotify',
          hasTrans: false,
          srcLang: spOrig.srcLang,
        };
        buildLyrics();   // 先把原歌词立即渲染出来，不等待翻译

        if (same || !targetLang) {
          cacheSet(cacheKey, current);
          return;
        }

        // 后台异步拉取翻译，失败不影响已显示的原歌词
        try {
          const texts = spOrig.spl.map(x => x.text);
          const trs = await translateViaProxy(texts, targetLang);
          if (seq !== loadSeq || !opened || !current || current.uri !== uri || detectTargetLang() !== targetLang) return;
          if (trs && trs.some(x => x && String(x).trim())) {
            const merged = spOrig.lines.map((l, i) => Object.assign({}, l, { tr: trs[i] || '' }));
            current = Object.assign({}, current, { lines: merged, hasTrans: true });
            cacheSet(cacheKey, current);
            buildLyrics();
          }
        } catch (e) { /* 翻译失败时保留原歌词 */ }
        return;
      }

      // 2) 兜底：QQ / 网易云（先拿原文再按需翻译，或直接由代理返回）
      const q = new URLSearchParams({ track: JSON.stringify({ title, artist, durationMs }), to: targetLang });
      const data = await fetchRetry(`${PROXY}/resolve?${q}`, 2, 2000).then(r => r.json());
      if (seq !== loadSeq || !opened) return;
      if (!data || !data.source || !(data.lines || []).length) {
        setMsg(tr2('fail'));
        current = null;
        return;
      }
      const srcLang2 = data.srcLang || guessLang(data.lines.map(ln => (ln.tokens || []).map(t => t.w).join('')));
      const same2 = !!srcLang2 && srcLang2 === targetLang;
      const lines2 = same2 ? data.lines.map(l => Object.assign({}, l, { tr: '' })) : data.lines;
      const hasTrans2 = same2 ? false : lines2.some(l => l.tr && l.tr.trim());
      current = { lines: lines2, uri, source: data.source, match: data.match, hasTrans: hasTrans2, srcLang: srcLang2 };
      if (same2 || hasTrans2) cacheSet(cacheKey, current);
      buildLyrics();
    } catch (e) {
      if (seq !== loadSeq) return;
      setMsg(tr2('fail'));
    }
  }

  /* ---- 预加载：队列里接下来的 9 首 ---- */
  const prefetching = new Set();
  let lastPrefetchAt = 0;

  // 预加载窗口：开始 10 首；同一个列表连续播放、窗口内全都有缓存后收缩到 5 首
  const PREFETCH_START = 10;
  const PREFETCH_MIN = 5;
  let prefetchDepth = PREFETCH_START;
  let prefetchSatisfied = 0;
  let lastContextUri = '';

  function currentContextUri() {
    try {
      const it = Spicetify.Player.data && Spicetify.Player.data.item;
      return (it && it.metadata && it.metadata.context_uri) || '';
    } catch (e) { return ''; }
  }

  async function prefetchQueue() {
    if (!opened) return;
    let items = [];
    try {
      const q = await Spicetify.Platform.PlayerAPI.getQueue();
      items = [...(q.nextUp || []), ...(q.queued || [])];
    } catch (e) {}
    if (!items.length) {
      try {
        const st = Spicetify.Platform.PlayerAPI.getState();
        items = (st.nextItems || []).map(x => (x && x.item) ? x.item : x).filter(Boolean);
      } catch (e) {}
    }

    const list = items.map(it => ({
      uri: it.uri,
      title: it.name || (it.metadata && it.metadata.title) || '',
      artist: (it.artists && it.artists[0] && it.artists[0].name) || (it.metadata && it.metadata.artist_name) || '',
      durationMs: (it.duration && it.duration.milliseconds) || 0,
    }))
      .filter(t => t.uri && t.uri.indexOf('spotify:track:') === 0 && t.title)
      .slice(0, prefetchDepth);

    // 同一个列表里，窗口内已经全部有缓存 → 把窗口从 10 收缩到 5
    const missing = list.filter(t => !cacheHas(t.uri) && !prefetching.has(t.uri));
    if (list.length >= 5 && !missing.length) {
      prefetchSatisfied++;
      if (prefetchSatisfied >= 2 && prefetchDepth > PREFETCH_MIN) prefetchDepth = PREFETCH_MIN;
    } else if (missing.length) {
      prefetchSatisfied = 0;
    }

    for (const t of list) {
      if (!opened) break;
      const tl = detectTargetLang();
      if (prefetching.has(t.uri)) continue;
      if (cacheHas(tl + ':' + t.uri)) continue;
      prefetching.add(t.uri);
      try {
        const q = new URLSearchParams({ track: JSON.stringify({ title: t.title, artist: t.artist, durationMs: t.durationMs }), to: tl });
        const data = await fetchRetry(`${PROXY}/resolve?${q}`, 1, 800).then(r => r.json());
        if (data && data.source && (data.lines || []).length) {
          const srcLangP = data.srcLang || guessLang(data.lines.map(ln => (ln.tokens || []).map(x => x.w).join('')));
          const sameP = !!srcLangP && srcLangP === tl;
          const linesP = sameP ? data.lines.map(l => Object.assign({}, l, { tr: '' })) : data.lines;
          const hasTransP = sameP ? false : linesP.some(l => l.tr && l.tr.trim());
          if (sameP || hasTransP) {
            cacheSet(tl + ':' + t.uri, { lines: linesP, source: data.source, hasTrans: hasTransP, srcLang: srcLangP });
          }
        }
      } catch (e) { /* 单首失败不影响其他 */ }
      prefetching.delete(t.uri);
      await new Promise(r => setTimeout(r, 900));   // 放慢，避免被源站限流
    }
  }

/* ================= 右上角浮动按钮 ================= */
  const JUMP_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>';
  const TOP_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16"/><path d="M12 20V9"/><path d="M6 14l6-6 6 6"/></svg>';

  let jumpBtn = null;
  let topBtn = null;
  let fabPlaced = false;

  function listScrollNode() {
    const page = document.querySelector('[data-testid="playlist-page"], [data-testid="album-page"]');
    if (!page) return null;
    let p = page;
    for (let i = 0; i < 8 && p; i++) {
      const s = getComputedStyle(p);
      if ((s.overflowY === 'auto' || s.overflowY === 'scroll') && p.scrollHeight > p.clientHeight + 50) return p;
      p = p.parentElement;
    }
    return null;
  }

  function fabAnchor() {
    const sc = listScrollNode();
    if (!sc) return null;
    const tb = document.querySelector('[data-testid="topbar"]');
    if (!tb) return null;
    const r = tb.getBoundingClientRect();
    if (!r.width) return null;
    return { sc, x: r.right - 42, y: r.top + r.height / 2 - 16 };
  }

  /** Spotify 的滚动容器会忽略 scrollTo({behavior:'smooth'})，只能自己补间 */
  function smoothScrollTo(sc, target, dur) {
    const from = sc.scrollTop;
    const delta = target - from;
    if (Math.abs(delta) < 2) return;
    const t0 = performance.now();
    const total = dur || 340;
    // 用 setInterval：窗口被遮挡时 requestAnimationFrame 不触发，滚动会静默失效
    const timer = setInterval(() => {
      const p = Math.min(1, (performance.now() - t0) / total);
      const e = 1 - Math.pow(1 - p, 3);
      sc.scrollTop = from + delta * e;
      if (p >= 1) clearInterval(timer);
    }, 16);
  }

  function makeFab(id, title, icon, onClick) {
    const b = document.createElement('button');
    b.id = id;
    b.type = 'button';
    b.className = 'qql-fab';
    b.title = title;
    b.innerHTML = icon;
    b.style.opacity = '0';
    b.addEventListener('click', e => { e.stopPropagation(); onClick(); });
    document.body.appendChild(b);
    return b;
  }

  function ensureFabs() {
    if (!jumpBtn || !document.body.contains(jumpBtn)) {
      jumpBtn = makeFab('qql-jump', '回到正在播放', JUMP_ICON, () => jumpToPlaying());
    }
    if (!topBtn || !document.body.contains(topBtn)) {
      topBtn = makeFab('qql-top', '回到顶部', TOP_ICON, () => {
        const sc = listScrollNode();
        if (sc) smoothScrollTo(sc, 0);
      });
    }
  }

/** 按钮位置下有弹出层（搜索下拉、账户菜单、对话框）时让路 */
  function coveredByPopover(x, y) {
    try {
      const stack = document.elementsFromPoint(x + 16, y + 16);
      const i = stack.findIndex(el => el === jumpBtn || (el.closest && el.closest('#qql-jump')));
      const near = i >= 0 ? stack.slice(i + 1, i + 4) : stack.slice(0, 3);
      return near.some(el => el && el.closest && el.closest('[role="menu"], [role="listbox"], [role="dialog"], [role="tooltip"]'));
    } catch (e) { return false; }
  }

  function updateFabs() {
    ensureFabs();

    // 译光面板打开时，这两个按钮要让位
    const rootEl = document.querySelector('.qql-root');
    if (rootEl && rootEl.classList.contains('qql-open')) {
      jumpBtn.style.opacity = '0';
      topBtn.style.opacity = '0';
      jumpBtn.style.pointerEvents = 'none';
      topBtn.style.pointerEvents = 'none';
      return;
    }

    const a = fabAnchor();
    if (!a) {
      // 还在列表页、只是顶栏一瞬间没渲染出来：保持原位，避免按钮闪烁导致点不中
      if (fabPlaced && listScrollNode()) {
        jumpBtn.style.opacity = '1';
        topBtn.style.opacity = '1';
        jumpBtn.style.pointerEvents = 'auto';
        topBtn.style.pointerEvents = 'auto';
        return;
      }
      jumpBtn.style.opacity = '0';
      topBtn.style.opacity = '0';
      jumpBtn.style.pointerEvents = 'none';
      topBtn.style.pointerEvents = 'none';
      fabPlaced = false;
      return;
    }
    jumpBtn.style.pointerEvents = 'auto';
    topBtn.style.pointerEvents = 'auto';
    jumpBtn.style.left = Math.round(a.x) + 'px';
    jumpBtn.style.top = Math.round(a.y) + 'px';
    topBtn.style.left = Math.round(a.x - 40) + 'px';
    topBtn.style.top = Math.round(a.y) + 'px';
    jumpBtn.style.opacity = '1';
    topBtn.style.opacity = a.sc.scrollTop > 80 ? '1' : '.3';

    // 有弹出菜单 / 对话框（搜索下拉、账户菜单、右键菜单）时整体让开
    const popoverOpen = [...document.querySelectorAll('[role="menu"], [role="dialog"], [role="menuitem"]')]
      .some(el => { const r = el.getBoundingClientRect(); return r.width > 60 && r.height > 20; });

    // 搜索框获得焦点时（搜索面板展开）也让开
    const ae = document.activeElement;
    const aeRole = (ae && ae.getAttribute && ae.getAttribute('role')) || '';
    const aeLabel = (ae && ae.getAttribute && (ae.getAttribute('placeholder') || ae.getAttribute('aria-label'))) || '';
    const searchFocused = !!(ae && ae.tagName === 'INPUT'
      && (aeRole === 'combobox' || aeRole === 'searchbox' || /搜索|search/i.test(aeLabel)));

    if (popoverOpen || searchFocused || coveredByPopover(a.x, a.y) || coveredByPopover(a.x - 40, a.y)) {
      jumpBtn.style.opacity = '0';
      topBtn.style.opacity = '0';
      jumpBtn.style.pointerEvents = 'none';
      topBtn.style.pointerEvents = 'none';
    }
    fabPlaced = true;
  }

  function currentTrackTitle() {
    try {
      const it = Spicetify.Player.data && Spicetify.Player.data.item;
      return (it && it.metadata && it.metadata.title) || '';
    } catch (e) { return ''; }
  }

  function findPlayingRow(sc) {
    const icon = document.querySelector('[data-testid="playing-icon"], .main-trackList-playingIcon');
    if (icon) {
      const r = icon.closest('[role="row"]');
      if (r) return r;
    }
    const title = currentTrackTitle();
    if (!title) return null;
    for (const r of sc.querySelectorAll('[role="row"]')) {
      if (r.getAttribute('aria-rowindex') === '1') continue;
      if ((r.innerText || '').indexOf(title) >= 0) return r;
    }
    return null;
  }

  function flashFab(btn) {
    if (!btn) return;
    btn.classList.add('qql-fab-nope');
    setTimeout(() => btn.classList.remove('qql-fab-nope'), 420);
  }

  function jumpToPlaying() {
    const sc = listScrollNode();
    if (!sc) { flashFab(jumpBtn); return; }

    const row = findPlayingRow(sc);
    if (row) {
      row.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }

    // 列表虚拟滚动，远处的行还没渲染：按曲目序号估算
    let idx = -1;
    try {
      const raw = Spicetify.Platform.PlayerAPI.getState().index;
      if (typeof raw === 'number') idx = raw;
      else if (raw && typeof raw.itemIndex === 'number') idx = raw.itemIndex;
    } catch (e) {}
    if (idx < 0) { flashFab(jumpBtn); return; }

    const rows = [...sc.querySelectorAll('[role="row"]')].filter(r => r.getAttribute('aria-rowindex') !== '1');
    if (!rows.length) { flashFab(jumpBtn); return; }
    const first = rows[0];
    const firstIdx = Math.max(0, (+first.getAttribute('aria-rowindex') || 2) - 2);
    const rowH = first.getBoundingClientRect().height || 56;
    const scRect = sc.getBoundingClientRect();
    const absFirst = first.getBoundingClientRect().top - scRect.top + sc.scrollTop;
    const absTarget = absFirst + (idx - firstIdx) * rowH;
    smoothScrollTo(sc, Math.max(0, absTarget - sc.clientHeight / 2 + rowH / 2));
  }

  
  /* ================= 渲染 ================= */
  function allocate(tokens, n) {
    if (n <= 0) return tokens.map(() => [0, 0]);
    const total = tokens.reduce((a, x) => a + (x.d || 0), 0) || 1;
    const raw = tokens.map(x => n * (x.d || 0) / total);
    const base = raw.map(Math.floor);
    let rem = n - base.reduce((a, b) => a + b, 0);
    const order = raw.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]);
    for (let k = 0; k < rem; k++) base[order[k % order.length][1]]++;
    let c = 0;
    return base.map(b => { const r = [c, c + b]; c += b; return r; });
  }

  /* 版权 / 来源说明行，例如「TME享有本翻译作品的著作权」 */
  const CREDIT_RE = /(TME|QQ\s*音乐|腾讯音乐|酷狗|酷我|网易云|虾米|咪咕).{0,30}(翻译|著作权|版权|提供|制作|出品)|本(翻译|歌词|歌曲).{0,14}(著作权|版权|所有)|(翻译|歌词).{0,10}(由|来自).{0,12}(提供|翻译)/i;
  const isCreditText = s => CREDIT_RE.test((s || '').trim());

  function buildLyrics() {
    if (!current) return;
    const lines = current.lines;
    trackEl.innerHTML = '';
    const items = [];
    const hasTrans = lines.some(l => l.tr && l.tr.trim());

    // 过滤掉「歌名 - 歌手」这类元信息行，以及时间超出歌曲长度的行
    const norm = s => (s || '').replace(/\s+/g, '').toLowerCase();
    let metaDur = 0;
    try { metaDur = Spicetify.Player.getDuration ? Spicetify.Player.getDuration() : 0; } catch (e) {}
    const tNorm = norm(titleEl.textContent);
    const aNorm = norm(subEl.textContent);
    const keep = ln => {
      const txt = norm(ln.tokens.map(t => t.w).join(''));
      if (!txt) return false;
      if (metaDur && ln.t > metaDur + 5000) return false;
      if (txt === tNorm) return false;
      if (tNorm.length >= 1 && aNorm && txt.includes(tNorm) && txt.includes(aNorm)) return false;
      if (tNorm.length >= 1 && txt.startsWith(tNorm) && txt.length > tNorm.length + 3) return false;   // 歌名 - 歌手
      return true;
    };

    lines.filter(keep).forEach(ln => {
      const origText = ln.tokens.map(t => t.w).join('');
      if (isCreditText(origText) || isCreditText(ln.tr)) return;   // 丢掉版权/来源说明行

      const lineEl = document.createElement('div');
      lineEl.className = 'qql-line' + (hasTrans && ln.tr ? '' : ' qql-hasnot');

      const rowO = document.createElement('div');
      rowO.className = 'qql-row';
      const o = document.createElement('span');
      o.className = 'qql-o';

      const tip = document.createElement('span');
      tip.className = 'qql-tip';
      const jump = document.createElement('button');
      jump.className = 'qql-jump';
      jump.textContent = '▶';
      jump.title = '从这里播放';
      jump.addEventListener('click', ev => {
        ev.stopPropagation();
        manual = 0;
        manualUntil = 0;
        if (Spicetify.Player.seek) Spicetify.Player.seek(ln.t);
      });
      const tlabel = document.createElement('span');
      tlabel.textContent = fmtTip(ln.t);
      tip.appendChild(jump);
      tip.appendChild(tlabel);

      const oBase = document.createElement('span');
      const oFill = document.createElement('span');
      oFill.className = 'qql-fill';
      const tokEls = ln.tokens.map(tk => {
        const s = document.createElement('span');
        s.textContent = tk.w;
        oBase.appendChild(s);
        return s;
      });
      oFill.innerHTML = oBase.innerHTML;
      o.appendChild(oBase);
      o.appendChild(oFill);
      o.appendChild(tip);
      rowO.appendChild(o);
      lineEl.appendChild(rowO);

      const rowT = document.createElement('div');
      rowT.className = 'qql-row qql-row-t';
      const t = document.createElement('span');
      t.className = 'qql-t';
      const tBase = document.createElement('span');
      const tFill = document.createElement('span');
      tFill.className = 'qql-fill';
      const chars = Array.from(ln.tr || '');
      const visIdx = [];
      chars.forEach((ch, i) => { if (ch !== ' ') visIdx.push(i); });
      const charEls = chars.map(ch => {
        const s = document.createElement('span');
        s.textContent = ch === ' ' ? '\u00A0' : ch;
        tBase.appendChild(s);
        return s;
      });
      tFill.innerHTML = tBase.innerHTML;
      t.appendChild(tBase);
      t.appendChild(tFill);
      rowT.appendChild(t);
      lineEl.appendChild(rowT);

      trackEl.appendChild(lineEl);

      items.push({
        lineEl, oBase, oFill, tBase, tFill, tokEls, charEls, visIdx,
        ranges: allocate(ln.tokens, visIdx.length),
        start: ln.t,
        tokX: null, tokW: null, chX: null, chW: null, measuredW: -1,
      });
    });

    // 兜底：如果过滤规则把整首歌词都干掉了，就直接显示原始行，别让用户看到空白
    if (!items.length) {
      trackEl.innerHTML = '';
      const rawItems = [];
      lines.forEach(ln => {
        const txt = (ln.tokens || []).map(t => t.w).join('');
        if (!txt.trim()) return;
        const el = document.createElement('div');
        el.className = 'qql-line';
        const o = document.createElement('div');
        o.className = 'qql-row';
        const os = document.createElement('span');
        os.className = 'qql-o';
        os.textContent = txt;
        o.appendChild(os);
        el.appendChild(o);
        if (ln.tr) {
          const t2 = document.createElement('div');
          t2.className = 'qql-row qql-row-t';
          const ts = document.createElement('span');
          ts.className = 'qql-t';
          ts.textContent = ln.tr;
          t2.appendChild(ts);
          el.appendChild(t2);
        }
        trackEl.appendChild(el);
        rawItems.push(null);
      });
      if (!rawItems.length) { setMsg(tr2('fail')); return; }
      rendered = { items: [], lines, hasTrans, raw: true };
      return;
    }

    rendered = { items, lines, hasTrans };
    try { syncTransAvailability(); } catch (e) {}
    activeIdx = -99;
    autoOff = 0;
    manual = 0;
    requestAnimationFrame(() => { try { updateFrame(nowMs() + settings.offset, true); } catch (e) {} });
  }

  function measure(it) {
    const ob = it.oBase.getBoundingClientRect();
    it.tokX = []; it.tokW = [];
    it.tokEls.forEach(s => {
      const r = s.getBoundingClientRect();
      it.tokX.push(r.left - ob.left);
      it.tokW.push(r.width);
    });
    it.chX = []; it.chW = [];
    if (it.visIdx.length) {
      const tb = it.tBase.getBoundingClientRect();
      it.visIdx.forEach(i => {
        const r = it.charEls[i].getBoundingClientRect();
        it.chX.push(r.left - tb.left);
        it.chW.push(r.width);
      });
    }
    it.measuredW = ob.width;
  }

  /* ================= 进度 ================= */
  let lastProg = -1;
  let lastTick = performance.now();

  function nowMs() {
    const p = Spicetify.Player.getProgress ? Spicetify.Player.getProgress() : 0;
    const now = performance.now();
    if (p !== lastProg) { lastProg = p; lastTick = now; }
    const playing = Spicetify.Player.isPlaying ? Spicetify.Player.isPlaying() : false;
    if (!playing) return p;
    return p + Math.min(400, now - lastTick);
  }

  let activeIdx = -99;
  let autoOff = 0;
  let manual = 0;
  let manualUntil = 0;
  let rafId = 0;

  function applyScroll() {
    trackEl.style.transform = `translateY(${-autoOff + manual}px)`;
  }

  function updateFrame(t, force) {
    // 播放图标放在最前面：即使后面任何一步抛错，图标也能正确刷新
    try {
      const isPlayingNow = !!(Spicetify.Player.isPlaying && Spicetify.Player.isPlaying());
      // 只在状态变化时替换图标：每帧重建会把 SVG 换掉，
      // 导致按下瞬间目标元素被销毁，click 事件丢失（表现为「点不动」）
      if (isPlayingNow !== lastPlayingState) {
        lastPlayingState = isPlayingNow;
        playBtn.innerHTML = isPlayingNow ? ICON.pause : ICON.play;
      }
    } catch (e) {}

    // 进度条
    try {
      const dur = Spicetify.Player.getDuration ? Spicetify.Player.getDuration() : 0;
      durEl.textContent = fmt(dur);
      if (!scrubbing) {
        const pct = dur ? Math.min(100, (t / dur) * 100) : 0;
        curEl.textContent = fmt(t);
        barFill.style.width = pct + '%';
        barKnob.style.left = pct + '%';
      }
    } catch (e) {}

    if (!rendered) return;
    const { items, lines } = rendered;

    let idx = -1;
    for (let i = 0; i < lines.length; i++) if (t >= lines[i].t) idx = i;

    const manualActive = performance.now() < manualUntil;

    if (idx !== activeIdx || force) {
      activeIdx = idx;
      items.forEach((it, i) => {
        it.lineEl.classList.toggle('qql-now', i === idx);
        it.lineEl.classList.toggle('qql-past', i < idx);
        const x = i < idx ? '9999px' : '0px';
        it.oFill.style.setProperty('--qql-x', x);
        it.tFill.style.setProperty('--qql-x', x);
      });

      const it = items[idx];
      if (it) {
        try { measure(it); } catch (e) {}
        autoOff = it.lineEl.offsetTop + it.lineEl.offsetHeight / 2 - bodyEl.clientHeight / 2;
        if (!manualActive) manual = 0;
        applyScroll();
      }
    } else if (!manualActive && manual !== 0) {
      manual = 0;
      applyScroll();
    }

    const it = items[idx];
    if (it) {
      if (it.tokX === null || Math.abs(it.oBase.getBoundingClientRect().width - it.measuredW) > 0.5) {
        try { measure(it); } catch (e) {}
      }
      const toks = lines[idx].tokens;
      let ti = -1;
      for (let i = 0; i < toks.length; i++) if (t >= toks[i].t) ti = i;

      if (ti >= 0) {
        const tk = toks[ti];
        const f = Math.min(1, Math.max(0, (t - tk.t) / Math.max(1, tk.d)));
        it.oFill.style.setProperty('--qql-x', ((it.tokX[ti] || 0) + (it.tokW[ti] || 0) * f) + 'px');

        if (it.chX && it.chX.length) {
          const [c0, c1] = it.ranges[ti];
          const pos = c0 + (c1 - c0) * f;
          const ci = Math.min(it.chX.length - 1, Math.max(0, Math.floor(pos)));
          const cf = pos - Math.floor(pos);
          it.tFill.style.setProperty('--qql-x', ((it.chX[ci] || 0) + (it.chW[ci] || 0) * cf) + 'px');
        }
      }
    }
  }

  function loop() {
    if (!opened) return;
    try { updateFrame(nowMs() + settings.offset); }
    catch (e) { console.error('[QQLyrics]', e); }
    rafId = requestAnimationFrame(loop);
  }

  /* ================= 开关 ================= */
  let opened = false;
  let ox = 0, oy = 0, maxR = 0;

  function setOrigin(el) {
    const W = window.innerWidth, H = window.innerHeight;
    let cx = W / 2, cy = H / 2;
    if (el && el.getBoundingClientRect) {
      const r = el.getBoundingClientRect();
      if (r.width) { cx = r.left + r.width / 2; cy = r.top + r.height / 2; }
    }
    ox = cx; oy = cy;
    maxR = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) + 60;
  }

  function open(fromEl) {
    if (opened) return;
    opened = true;
    setOrigin(fromEl);
    trackEl.style.transition = '';   // 上次滚动可能残留 none

    root.style.transition = 'none';
    root.style.clipPath = `circle(0px at ${ox}px ${oy}px)`;
    root.classList.add('qql-open');
    void root.offsetWidth;
    root.style.transition = 'clip-path .55s cubic-bezier(.22,1,.36,1)';
    root.style.clipPath = `circle(${maxR}px at ${ox}px ${oy}px)`;

    const item = Spicetify.Player.data && Spicetify.Player.data.item;
    // 延后到下一帧：先让展开动画拿到第一帧，避免点击瞬间卡住
    setTimeout(() => { if (opened && item) loadForTrack(item); }, 24);
    lastProg = -1;
    rafId = requestAnimationFrame(loop);

    setTimeout(() => {
      root.style.transition = '';
      root.style.clipPath = 'none';
    }, 600);
  }

  function close() {
    if (!opened) return;
    opened = false;
    cancelAnimationFrame(rafId);
    root.classList.remove('qql-exp');

    root.style.transition = 'none';
    root.style.clipPath = `circle(${maxR}px at ${ox}px ${oy}px)`;
    void root.offsetWidth;
    root.style.transition = 'clip-path .45s cubic-bezier(.4,0,.7,.2)';
    root.style.clipPath = `circle(0px at ${ox}px ${oy}px)`;

    setTimeout(() => {
      root.classList.remove('qql-open');
      root.style.transition = '';
      root.style.clipPath = '';
    }, 470);
  }

  $('.qql-collapse').addEventListener('click', close);

  /* ================= 交互 ================= */
  /* ---- 语言切换 ---- */
  const langBtn = $('.qql-lang');

  const LANG_NAMES = { zh: '中文', en: 'English', ja: '日本語', ko: '한국어', ru: 'Русский', es: 'Español', fr: 'Français', ar: 'العربية' };
  // 「译」按钮上的字按语言换；没有通用简写的回退到 TR
  const TRANS_WORD = { zh: '译', en: 'TR', ja: '訳', ko: '번역', ru: 'ПЕР', es: 'TRAD', fr: 'TRAD', ar: 'TR' };

  function setTransLabel(code) {
    const btn = $('.qql-trans');
    if (!btn) return;
    const text = TRANS_WORD[code] || 'TR';
    let cur = btn.querySelector('.qql-trans-t');
    if (!cur) {
      btn.textContent = '';
      cur = document.createElement('span');
      cur.className = 'qql-trans-t';
      cur.textContent = text;
      btn.appendChild(cur);
      return;
    }
    if (cur.textContent === text) return;
    // 交叉溶解：新字叠在上面淡入，旧字同时淡出
    const nu = document.createElement('span');
    nu.className = 'qql-trans-t qql-trans-abs';
    nu.textContent = text;
    nu.style.opacity = '0';
    btn.appendChild(nu);
    setTimeout(() => { nu.style.opacity = '1'; cur.style.opacity = '0'; }, 16);
    setTimeout(() => {
      if (cur.parentNode) cur.parentNode.removeChild(cur);
      nu.classList.remove('qql-trans-abs');
      nu.style.opacity = '';
    }, 240);
  }

  let langMenuEl = null;

  function closeLangMenu(fade) {
    document.removeEventListener('mousemove', onDocMove);
    document.removeEventListener('mousedown', onDocDown);
    const el = langMenuEl;
    langMenuEl = null;
    if (!el) return;
    if (!fade) { el.remove(); return; }
    // 快速淡出（0.1s）再移除
    el.style.transition = 'opacity .1s linear';
    el.style.opacity = '0';
    setTimeout(() => el.remove(), 110);
  }

  function onDocDown(ev) {
    if (!langMenuEl) return;
    if (langMenuEl.contains(ev.target)) return;
    // 点在语言按钮上：交给 click 做开关
    if (ev.target && ev.target.closest && ev.target.closest('.qql-lang')) return;
    closeLangMenu(true);
  }

  // 鼠标向左离开菜单所在的竖条、或向右移出窗口边缘，自动收回
  function onDocMove(ev) {
    if (!langMenuEl) return;
    const r = langMenuEl.getBoundingClientRect();
    // 左边界放宽到「译」按钮的最左侧，右边界是窗口边缘
    let leftLimit = r.left;
    const transBtn = $('.qql-trans');
    if (transBtn) leftLimit = Math.min(leftLimit, transBtn.getBoundingClientRect().left);
    if (ev.clientX < leftLimit - 8) { closeLangMenu(true); return; }
    if (ev.clientX > window.innerWidth - 4) { closeLangMenu(true); }
  }

  function pickLang(code, item) {
    if (!langMenuEl) return;
    const offset = item.offsetTop;

    // 其余选项快速淡出（0.1s，位移结束时早就看不见了）
    [...langMenuEl.querySelectorAll('.qql-langitem')].forEach(el => {
      if (el === item) return;
      el.style.transition = 'opacity .1s linear';
      el.style.opacity = '0';
    });

    // 选中的那个向上移动到按钮位置
    item.style.transition = 'transform .24s cubic-bezier(.22,1,.36,1)';
    item.style.transform = 'translateY(-' + offset + 'px)';

    setTimeout(() => {
      closeLangMenu();
      settings.targetLang = code;
      saveSettings();
      refreshLangBtn();
      current = null;
      rendered = null;
      const tr = Spicetify.Player.data && Spicetify.Player.data.item;
      if (tr) loadForTrack(tr);
    }, 240);
  }

  /**
   * 叠在一起依次落下：
   * 所有按钮先重合在按钮位置，然后依次向下落到各自的卡位。
   * 减速距离最多 21px（按钮半径），所以看起来是匀速下落、最后轻轻刹住。
   */
  function dropItems(items) {
    const DUR = 300;
    const T1 = 0.74;          // 前 74% 时间匀速，后面减速
    items.forEach((el, i) => {
      const D = el.offsetTop;  // 从按钮位置到卡位的距离
      if (D <= 0) return;
      const decel = Math.min(21, D);
      const linear = (D - decel) / D;
      el.style.transform = 'translateY(' + (-D) + 'px)';
      const delay = i * 52;
      const t0 = performance.now() + delay;
      const timer = setInterval(() => {
        const p = Math.max(0, Math.min(1, (performance.now() - t0) / DUR));
        if (performance.now() < t0) return;
        let prog;
        if (p <= T1) {
          prog = linear * (p / T1);
        } else {
          const q = (p - T1) / (1 - T1);
          prog = linear + (1 - linear) * (1 - Math.pow(1 - q, 3));
        }
        el.style.transform = 'translateY(' + (-D * (1 - prog)) + 'px)';
        if (p >= 1) {
          el.style.transform = '';
          clearInterval(timer);
        }
      }, 16);
    });
  }

  function openLangMenu() {
    closeLangMenu();
    const btn = $('.qql-lang');
    const rootEl = root;
    if (!btn || !rootEl) return;
    const br = btn.getBoundingClientRect();
    const rr = rootEl.getBoundingClientRect();
    const cur = detectTargetLang();

    const menu = document.createElement('div');
    menu.className = 'qql-langmenu';
    menu.style.left = Math.round(br.left - rr.left) + 'px';
    menu.style.top = Math.round(br.top - rr.top) + 'px';

    const items = [];
    LANGS.forEach(([code, label]) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'qql-langitem' + (code === cur ? ' qql-on' : '');
      item.textContent = label;
      item.title = LANG_NAMES[code] || code;
      item.addEventListener('click', ev => { ev.stopPropagation(); pickLang(code, item); });
      menu.appendChild(item);
      items.push(item);
    });

    rootEl.appendChild(menu);
    langMenuEl = menu;
    dropItems(items);

    setTimeout(() => {
      document.addEventListener('mousedown', onDocDown);
      document.addEventListener('mousemove', onDocMove);
    }, 0);
  }

  function refreshLangBtn() {
    if (!langBtn) return;
    const code = detectTargetLang();
    const auto = !settings.targetLang || settings.targetLang === 'auto';
    langBtn.textContent = langLabel(code);
    try { syncTransAvailability(); } catch (e) {}
    langBtn.title = (auto ? '自动跟随界面语言：' : '翻译为：') + (LANG_NAMES[code] || code) + '（点击选择）';
    document.body.classList.toggle('qql-rtl', code === 'ar');
    setTransLabel(code);
  }

  if (langBtn) {
    // 用 mousedown 而不是 click：click 之前 document 上的关闭逻辑会先跑一遍，
    // 导致「开→关→再开」看起来关不掉。stopPropagation 让 document 收不到这次按下。
    langBtn.addEventListener('mousedown', ev => {
      ev.stopPropagation();
      ev.preventDefault();
      if (langMenuEl) closeLangMenu(true);
      else openLangMenu();
    });
    refreshLangBtn();
  }

  $('.qql-trans').addEventListener('click', () => {
    if (document.querySelector('.qql-trans').classList.contains('qql-na')) return;
    settings.showTrans = !settings.showTrans;
    saveSettings();
    applySettings();
    if (rendered) { rendered.items.forEach(it => { it.measuredW = -1; }); activeIdx = -99; updateFrame(nowMs(), true); }
  });

  artEl.addEventListener('click', () => {
    root.classList.toggle('qql-exp');
    setTimeout(() => { activeIdx = -99; updateFrame(nowMs() + settings.offset, true); }, 500);
  });

  playBtn.addEventListener('click', () => Spicetify.Player.togglePlay && Spicetify.Player.togglePlay());
  $('.qql-bprev').addEventListener('click', () => Spicetify.Player.back && Spicetify.Player.back());
  $('.qql-bnext').addEventListener('click', () => Spicetify.Player.next && Spicetify.Player.next());

  let shuffleState = false;
  function refreshMode() {
    let on = shuffleState;
    try { if (Spicetify.Player.getShuffle) on = !!Spicetify.Player.getShuffle(); } catch (e) { on = shuffleState; }
    shuffleState = on;
    modeBtn.innerHTML = on ? ICON.shuffle : ICON.listloop;
    modeBtn.classList.toggle('qql-on', on);
    modeBtn.title = on ? '随机播放' : '列表循环';
  }
  modeBtn.addEventListener('click', () => {
    shuffleState = !shuffleState;
    try { if (Spicetify.Player.toggleShuffle) Spicetify.Player.toggleShuffle(); } catch (e) {}
    refreshMode();
    setTimeout(refreshMode, 400);
  });
  try { refreshMode(); } catch (e) {}

  /* 音量浮层 */
  const volPop = $('.qql-volpop');
  const volTrack = $('.qql-voltrack');
  const volFill = $('.qql-voltrack > i');
  const volKnob = $('.qql-voltrack > b');
  const volNum = $('.qql-volnum');
  const volBtn = $('.qql-volbtn');

  function paintVol() {
    let v = 0.7;
    try { if (Spicetify.Player.getVolume) v = Spicetify.Player.getVolume(); } catch (e) {}
    const pct = Math.round(v * 100);
    volFill.style.height = pct + '%';
    volKnob.style.bottom = pct + '%';
    volNum.textContent = pct + '%';
  }
  function setVolAt(clientY) {
    const r = volTrack.getBoundingClientRect();
    const p = 1 - Math.min(1, Math.max(0, (clientY - r.top) / r.height));
    Spicetify.Player.setVolume && Spicetify.Player.setVolume(p);
    paintVol();
  }
  volBtn.addEventListener('click', e => {
    e.stopPropagation();
    const r = volBtn.getBoundingClientRect();
    volPop.style.left = Math.round(r.left + r.width / 2 - 31) + 'px';
    volPop.style.bottom = Math.round(window.innerHeight - r.top + 14) + 'px';
    volPop.classList.toggle('qql-show');
    paintVol();
  });
  volTrack.addEventListener('mousedown', e => {
    e.stopPropagation();
    setVolAt(e.clientY);
    const mv = ev => setVolAt(ev.clientY);
    const up = () => {
      window.removeEventListener('mousemove', mv);
      window.removeEventListener('mouseup', up);
    };
    window.addEventListener('mousemove', mv);
    window.addEventListener('mouseup', up);
  });
  root.addEventListener('click', e => {
    if (!e.target.closest('.qql-volpop') && !e.target.closest('.qql-volbtn')) volPop.classList.remove('qql-show');
  });

  function seekAt(clientX) {
    const r = barEl.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    const dur = Spicetify.Player.getDuration ? Spicetify.Player.getDuration() : 0;
    if (dur && Spicetify.Player.seek) Spicetify.Player.seek(p * dur);
    curEl.textContent = fmt(p * dur);
    barFill.style.width = (p * 100) + '%';
    barKnob.style.left = (p * 100) + '%';
  }
  barEl.addEventListener('mousedown', e => {
    e.preventDefault();
    e.stopPropagation();
    scrubbing = true;
    barEl.classList.add('qql-scrub');
    seekAt(e.clientX);
  });
  window.addEventListener('mousemove', e => {
    if (scrubbing) seekAt(e.clientX);
  });
  window.addEventListener('mouseup', () => {
    if (!scrubbing) return;
    scrubbing = false;
    barEl.classList.remove('qql-scrub');
  });

  /* 滚轮：方向已反转
     这里临时关掉 transition 是为了滚动跟手，
     但必须在一小段时间后恢复，否则换句时的滚动动画会永久失效 */
  let wheelTimer = 0;
  let lastPlayingState = null;

  bodyEl.addEventListener('wheel', e => {
    e.preventDefault();
    if (!rendered) return;   // 没有歌词时不允许滚动
    manual -= e.deltaY;
    manual = Math.max(-3000, Math.min(3000, manual));
    manualUntil = performance.now() + 4000;
    trackEl.style.transition = 'none';
    applyScroll();
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(() => {
      if (!dragging) trackEl.style.transition = '';
    }, 260);
  }, { passive: false });

  /* 拖拽 */
  let dragging = false, dragStartY = 0, dragStartManual = 0, moved = 0;
  bodyEl.addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    dragging = true;
    moved = 0;
    dragStartY = e.clientY;
    dragStartManual = manual;
    manualUntil = performance.now() + 4000;
    bodyEl.classList.add('qql-drag');
    trackEl.style.transition = 'none';
  });
  window.addEventListener('mousemove', e => {
    if (!dragging) return;
    moved = Math.abs(e.clientY - dragStartY);
    manual = dragStartManual + (e.clientY - dragStartY);
    manual = Math.max(-3000, Math.min(3000, manual));
    manualUntil = performance.now() + 4000;
    applyScroll();
  });
  window.addEventListener('mouseup', () => {
    if (!dragging) return;
    dragging = false;
    bodyEl.classList.remove('qql-drag');
    trackEl.style.transition = '';
    manualUntil = performance.now() + 4000;
  });

  /* 歌词区：只拖动/滚动，不再整行点击跳转 */

  document.addEventListener('keydown', e => {
    if (e.ctrlKey && e.shiftKey && (e.key === 'L' || e.key === 'l')) {
      e.preventDefault();
      if (opened) close(); else open();
    }
    if (e.key === 'Escape' && opened) close();
  });

  if (Spicetify.Player.addEventListener) {
    Spicetify.Player.addEventListener('songchange', () => {
      const item = Spicetify.Player.data && Spicetify.Player.data.item;
      if (!opened) {
        current = null;
        rendered = null;
        return;
      }
      if (item) loadForTrack(item);
      // 换了播放列表就把预加载窗口重置回 10 首
      const ctx = currentContextUri();
      if (ctx && ctx !== lastContextUri) {
        lastContextUri = ctx;
        prefetchDepth = PREFETCH_START;
        prefetchSatisfied = 0;
      }
    });
    Spicetify.Player.addEventListener('onplaypause', () => {
      if (opened) updateFrame(nowMs(), true);
    });
  }

  console.log('[QQLyrics] v3 已加载');
})();
