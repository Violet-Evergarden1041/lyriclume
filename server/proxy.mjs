/**
 * QQLyrics 本地代理
 * 只为解决 CORS：把 QQ 音乐接口转发到 http://127.0.0.1:18787
 * 只监听本机，不对外暴露。
 */
import http from 'node:http';
import { searchSongs, getSongLyrics, matchTrack } from './qq.mjs';
import { matchNetease, getNeteaseLyrics } from './netease.mjs';
import { translateLines, detectLang } from './translate.mjs';

const PORT = 18787;
const HOST = '127.0.0.1';

/* 简单内存缓存，避免同一首歌反复请求 */
const cache = new Map();
const CACHE_MAX = 200;

function simpleHash(s) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return h.toString(36);
}

function json(res, code, data) {
  const body = JSON.stringify(data);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

/* 匹配结果缓存，避免 /match 和 /resolve 各打一遍源站 */
async function cachedMatch(track) {
  const k = 'm:' + (track.title || '') + '|' + (track.artist || '') + '|' + (track.durationMs || 0);
  if (cache.has(k)) return cache.get(k);
  const m = await matchTrack(track);
  if (m && m.best) {
    if (cache.size > CACHE_MAX) cache.clear();
    cache.set(k, m);
  }
  return m;
}

async function cachedNeteaseMatch(track) {
  const k = 'nm:' + (track.title || '') + '|' + (track.artist || '') + '|' + (track.durationMs || 0);
  if (cache.has(k)) return cache.get(k);
  const m = await matchNetease(track);
  if (m && m.best) {
    if (cache.size > CACHE_MAX) cache.clear();
    cache.set(k, m);
  }
  return m;
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': '*',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    });
    return res.end();
  }

  const u = new URL(req.url, `http://${HOST}:${PORT}`);

  try {
    if (u.pathname === '/health') {
      return json(res, 200, { ok: true, name: 'qqlyrics-proxy', version: 1 });
    }

    if (u.pathname === '/search') {
      const w = u.searchParams.get('w') || '';
      if (!w) return json(res, 400, { error: 'missing w' });
      const key = 's:' + w;
      if (cache.has(key)) return json(res, 200, cache.get(key));
      const list = await searchSongs(w, 10);
      cache.set(key, list);
      return json(res, 200, list);
    }

    if (u.pathname === '/lyric') {
      const mid = u.searchParams.get('mid');
      const id = u.searchParams.get('id');
      if (!mid || !id) return json(res, 400, { error: 'missing mid/id' });
      const key = `l:${mid}:${id}`;
      if (cache.has(key)) return json(res, 200, cache.get(key));
      const data = await getSongLyrics(mid, id);
      if (cache.size > CACHE_MAX) cache.clear();
      cache.set(key, data);
      return json(res, 200, data);
    }

    if (u.pathname === '/match') {
      const track = JSON.parse(u.searchParams.get('track') || '{}');
      const key = 'm:' + (track.title || '') + '|' + (track.artist || '') + '|' + (track.durationMs || 0);
      if (cache.has(key)) return json(res, 200, cache.get(key));
      const m = await cachedMatch(track);
      if (m && m.best) {
        if (cache.size > CACHE_MAX) cache.clear();
        cache.set(key, m);
      }
      return json(res, 200, m);
    }

    /* 统一入口：网易云优先，失败再退回 QQ；两边都拿不到就返回空 */
/* 统一入口：网易云优先，失败再退回 QQ；两边都拿不到就返回空 */
    /* 单纯翻译：前端送来的行数组做机翻，不依赖 QQ/网易云 */
    if (u.pathname === '/translate') {
      const to = (u.searchParams.get('to') || '').trim().toLowerCase();
      let texts = [];
      if (req.method === 'POST') {
        let body = '';
        for await (const chunk of req) body += chunk;
        try { texts = JSON.parse(body || '{}').lines || []; } catch (e) { texts = []; }
      } else {
        try { texts = JSON.parse(u.searchParams.get('lines') || '[]'); } catch (e) { texts = []; }
      }
      if (!to || !Array.isArray(texts) || !texts.length) return json(res, 400, { error: 'missing to/lines' });
      const key = 't:' + to + ':' + simpleHash(texts.join('\u0001'));
      if (cache.has(key)) return json(res, 200, cache.get(key));
      try {
        const r = await translateLines(texts, to);
        const out = { texts: r.texts, provider: r.provider };
        if (cache.size > CACHE_MAX) cache.clear();
        cache.set(key, out);
        return json(res, 200, out);
      } catch (e) {
        return json(res, 200, { texts: texts.map(() => ''), provider: null });
      }
    }

    if (u.pathname === '/resolve') {
      const track = JSON.parse(u.searchParams.get('track') || '{}');
      const to = (u.searchParams.get('to') || '').trim().toLowerCase();
      const key = 'r:' + (track.title || '') + '|' + (track.artist || '') + '|' + (track.durationMs || 0);
      const tkey = to ? key + '|' + to : key;
      if (cache.has(tkey)) return json(res, 200, cache.get(tkey));

      const usable = lines => (lines || []).filter(l => {
        const txt = (l.tokens || []).map(t => t.w).join('').trim();
        return txt.length > 0;
      });

      let out = { source: null, lines: [], match: null };

      // 1) 网易云（过滤低分误匹配，避免拉到别的歌的歌词）
      try {
        const m = await cachedNeteaseMatch(track);
        const good = ((m && m.candidates) || []).filter(c => (c.score || 0) >= 65);
        if (good.length) {
          let ci = 0;
          for (const c of good.slice(0, 3)) {
            if (ci++ > 0) await new Promise(r => setTimeout(r, 700));
            try {
              const d = await getNeteaseLyrics(c.id);
              if (usable(d.lines).length >= 3) {
                out = { source: 'netease', lines: d.lines, hasTrans: !!d.hasTrans, match: c };
                break;
              }
            } catch (e) { /* 换下一个候选 */ }
          }
        }
      } catch (e) { /* 网易云不可用，走 QQ */ }

      // 2) QQ 音乐兜底（同样要求最低匹配分）
      if (!out.source) {
        try {
          const m = await cachedMatch(track);
          const goodQ = ((m && m.candidates) || []).filter(c => (c.score || 0) >= 65);
          let cj = 0;
          for (const c of goodQ.slice(0, 3)) {
            if (cj++ > 0) await new Promise(r => setTimeout(r, 700));
            try {
              const d = await getSongLyrics(c.songmid, c.songid);
              if (usable(d.lines).length >= 3) {
                out = { source: 'qq', lines: d.lines, hasTrans: true, match: c };
                break;
              }
            } catch (e) { /* 换下一个候选 */ }
          }
        } catch (e) { /* QQ 也不可用 */ }
      }

      // 源站限流是间歇性的，失败后再试两次
      if (!out.source) {
        for (const wait of [1200, 3000]) {
        if (out.source) break;
        await new Promise(r => setTimeout(r, wait));
        try {
          const m2 = await cachedMatch(track);
          const goodQ2 = ((m2 && m2.candidates) || []).filter(c => (c.score || 0) >= 65);
          for (const c of goodQ2.slice(0, 2)) {
            try {
              const d2 = await getSongLyrics(c.songmid, c.songid);
              if (usable(d2.lines).length >= 3) {
                out = { source: 'qq', lines: d2.lines, hasTrans: true, match: c };
                break;
              }
            } catch (e) { /* 再换一个 */ }
          }
        } catch (e) { /* 还是失败就算了 */ }
        }
      }

      if (!out.source) return json(res, 200, out);

      // 源语言：给前端判断「目标语言 = 原文语言」用
      const allTexts = out.lines.map(l => (l.tokens || []).map(t => t.w).join(''));
      out.srcLang = detectLang(allTexts);

      // 目标语言处理：
      // - 同语种（to === srcLang）：明确清空译文，绝不泄漏平台自带的中文译文
      // - 目标非中文且机翻失败：同样清空平台中文译文，避免日语/英语模式下出现中文翻译
      if (to) {
        const texts = allTexts;
        const srcLang = out.srcLang;
        if (to === srcLang) {
          out = Object.assign({}, out, {
            lines: out.lines.map(l => Object.assign({}, l, { tr: '' })),
            hasTrans: false,
            translatedTo: to,
          });
        } else {
          const hasHuman = out.lines.filter(l => l.tr && l.tr.trim()).length;
          const needMachine = to !== 'zh' || hasHuman < out.lines.length * 0.3;
          if (needMachine) {
            let translated = false;
            try {
              const r = await translateLines(texts, to);
              if (r.provider && Array.isArray(r.texts) && r.texts.some(x => x && String(x).trim())) {
                out = Object.assign({}, out, {
                  lines: out.lines.map((l, i) => Object.assign({}, l, { tr: r.texts[i] || '' })),
                  hasTrans: true,
                  translatedTo: to,
                  translator: r.provider,
                });
                translated = true;
              }
            } catch (e) {}
            if (!translated && to !== 'zh') {
              out = Object.assign({}, out, {
                lines: out.lines.map(l => Object.assign({}, l, { tr: '' })),
                hasTrans: false,
              });
            }
          }
        }
      }

      if (cache.size > CACHE_MAX) cache.clear();
      // 原文结果总是缓存；语言版只有翻译成功才缓存，否则下次还要重试
      if (tkey === key) cache.set(key, out);
      else if (out.translator) cache.set(tkey, out);
      return json(res, 200, out);
    }

    return json(res, 404, { error: 'not found' });
  } catch (e) {
    console.error('[proxy]', u.pathname, e);
    return json(res, 500, { error: String(e && e.message || e) });
  }
});

server.on('error', e => {
  // 端口已被占用 = 已经有一个在跑，直接安静退出
  if (e && e.code === 'EADDRINUSE') process.exit(0);
  console.error('[proxy]', e);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log(`QQLyrics proxy listening on http://${HOST}:${PORT}`);
});

