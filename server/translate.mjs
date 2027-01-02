/**
 * 歌词翻译：无需 API Key 的免费通道
 * 主：Google gtx（海外直连，质量最好）
 * 备：Bing（edge 取临时票据）
 * 兜底：Yandex（俄语强）
 *
 * 传入整首歌的逐行文本，保证行数对齐
 */
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------------- Google ---------------- */

async function googleOne(text, to) {
  const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl='
    + encodeURIComponent(to) + '&dt=t&q=' + encodeURIComponent(text);
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error('google HTTP ' + res.status);
  const j = await res.json();
  const segs = (j && j[0]) || [];
  return segs.map(s => s[0]).join('');
}

/* ---------------- Bing ---------------- */

let bingToken = null;
let bingTokenAt = 0;

async function getBingToken() {
  if (bingToken && Date.now() - bingTokenAt < 8 * 60 * 1000) return bingToken;
  const res = await fetch('https://edge.microsoft.com/translate/auth', { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error('bing auth HTTP ' + res.status);
  bingToken = (await res.text()).trim();
  bingTokenAt = Date.now();
  return bingToken;
}

async function bingOne(text, to, from) {
  const tk = await getBingToken();
  const url = 'https://api-edge.cognitive.microsofttranslator.com/translate?api-version=3.0'
    + (from && from !== 'auto' ? '&from=' + encodeURIComponent(from) : '')
    + '&to=' + encodeURIComponent(to);
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tk, 'User-Agent': UA },
    body: JSON.stringify([{ Text: text }]),
  });
  if (!res.ok) {
    if (res.status === 401) { bingToken = null; }
    throw new Error('bing HTTP ' + res.status);
  }
  const j = await res.json();
  return (j && j[0] && j[0].translations && j[0].translations[0] && j[0].translations[0].text) || '';
}

/* ---------------- Yandex ---------------- */

async function yandexOne(text, to) {
  const res = await fetch('https://translate.yandex.net/api/v1/tr.json/translate?lang=auto-' + encodeURIComponent(to), {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA },
    body: new URLSearchParams({ text }),
  });
  if (!res.ok) throw new Error('yandex HTTP ' + res.status);
  const j = await res.json();
  return (j && j.text && j.text[0]) || '';
}

/* ---------------- 批量 + 对齐 ---------------- */

const PROVIDERS = [
  { name: 'google', fn: googleOne },
  { name: 'bing', fn: bingOne },
  { name: 'yandex', fn: yandexOne },
];

/** 把行切成块，每块不超过 limit 个字符（中日韩字符 URL 编码后占 9 字节，450 字内可稳妥避免 Google GET URL 过长 414） */
function chunk(lines, limit = 450) {
  const out = [];
  let cur = [];
  let len = 0;
  for (const line of lines) {
    const add = line.length + 1;
    if (cur.length && len + add > limit) { out.push(cur); cur = []; len = 0; }
    cur.push(line);
    len += add;
  }
  if (cur.length) out.push(cur);
  return out;
}

/**
 * 用某个引擎翻译一块：整块用换行连接，返回行数组
 * 行数不一致就退回逐行翻译
 */
async function translateChunkWith(provider, lines, to, from) {
  const joined = lines.join('\n');
  let text = '';
  try {
    text = await provider.fn(joined, to, from);
  } catch (e) {
    throw e;
  }
  const got = String(text || '').split('\n').map(s => s.trim()).filter(s => s.length > 0);
  if (got.length === lines.length) return got.map((s, i) => s || lines[i]);

  // 行数不对：逐行重试这一块
  const out = [];
  for (const line of lines) {
    try {
      const t = await provider.fn(line, to, from);
      out.push(String(t || '').replace(/\n/g, ' ').trim());
    } catch (e) {
      out.push('');
    }
    await sleep(80);
  }
  return out;
}

/**
 * 翻译整首歌的歌词行
 * texts: 原文数组
 * to: 目标语言（如 'ru' / 'ja' / 'ko' / 'es' / 'fr' / 'ar' / 'en' / 'zh'）
 * 返回 { texts, provider } —— texts 与输入一一对应，失败的位置为空串
 */
/** 用字符范围粗判源语言，避免整块被当成一种语言（混排歌词常见） */
export function detectLang(lines) {
  const s = (lines || []).join(' ');
  if (/[\u0600-\u06FF]/.test(s)) return 'ar';
  if (/[\u0400-\u04FF]/.test(s)) return 'ru';
  if (/[\uAC00-\uD7AF]/.test(s)) return 'ko';
  if (/[\u3040-\u30FF]/.test(s)) return 'ja';
  if (/[\u4E00-\u9FFF]/.test(s)) return 'zh';
  return 'en';
}

export async function translateLines(texts, to, from = 'auto') {
  const src = texts.filter(t => t && t.trim());
  const srcLang = (from && from !== 'auto') ? from : detectLang(src);
  if (srcLang === to) return { texts: texts.slice(), provider: 'same' };
  if (!src.length) return { texts: texts.map(() => ''), provider: null };

  const parts = chunk(src, 450);
  const results = new Array(src.length).fill('');

  let provider = null;
  for (const p of PROVIDERS) {
    let ok = 0;
    let idx = 0;
    const trial = [];
    try {
      for (const part of parts) {
        const got = await translateChunkWith(p, part, to, srcLang);
        trial.push(got);
        ok += got.filter(x => x).length;
        idx += part.length;
        await sleep(120);
      }
      if (ok < src.length * 0.6) throw new Error('too few translated lines');
      provider = p.name;
      // 拼回原顺序
      let cursor = 0;
      for (const got of trial) {
        for (const line of got) { results[cursor++] = line; }
      }
      break;
    } catch (e) {
      // 换下一个引擎
    }
  }

  // 映射回原始下标（跳过空行）
  const out = [];
  let k = 0;
  for (const t of texts) {
    if (t && t.trim()) out.push(results[k++] || '');
    else out.push('');
  }
  return { texts: out, provider };
}
