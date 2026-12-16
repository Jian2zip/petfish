/* 共用工具：跳脫、時間格式、Markdown、[[雙向連結]]、Toast、對話框 */
(function () {
  const U = (R.u = {});

  U.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  U.uid = (p) => (p || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  U.now = () => new Date().toISOString();
  U.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  U.clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* 預估閱讀時長：中日文 450 字/分、英文 240 詞/分 */
  U.countReading = (text) => {
    const cjk = (text.match(/[぀-ヿ㐀-鿿豈-﫿]/g) || []).length;
    const words = (text.replace(/[぀-ヿ㐀-鿿豈-﫿]/g, ' ').match(/[A-Za-z0-9À-ɏ'’-]+/g) || []).length;
    return { cjk, words, minutes: cjk / 450 + words / 240 };
  };
  U.fmtMin = (m) => {
    m = Math.max(1, Math.round(m));
    if (m < 60) return m + ' min';
    const h = Math.floor(m / 60), r = m % 60;
    return h + 'h' + (r ? ' ' + r + 'm' : '');
  };
  U.fmtMinShort = (m) => {
    m = Math.max(1, Math.round(m));
    if (m < 60) return m + 'm';
    return Math.round(m / 60) + 'h';
  };
  U.localDate = (d) => {
    d = d ? new Date(d) : new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };
  U.fmtDate = (iso) => {
    if (!iso) return '';
    const d = new Date(iso), n = new Date();
    if (d.toDateString() === n.toDateString()) return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    if (d.getFullYear() === n.getFullYear()) return (d.getMonth() + 1) + '月' + d.getDate() + '日';
    return d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate();
  };
  U.fmtRel = (iso) => {
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 60) return '剛剛';
    if (s < 3600) return Math.floor(s / 60) + ' 分鐘前';
    if (s < 86400) return Math.floor(s / 3600) + ' 小時前';
    if (s < 86400 * 30) return Math.floor(s / 86400) + ' 天前';
    return U.fmtDate(iso);
  };
  U.fmtAgoShort = (iso) => {
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 3600) return Math.max(1, Math.floor(s / 60)) + '分';
    if (s < 86400) return Math.floor(s / 3600) + '小時';
    if (s < 86400 * 7) return Math.floor(s / 86400) + '天';
    return U.fmtDate(iso);
  };
  U.firstSentence = (t, n) => {
    const s = String(t || '').replace(/^---[\s\S]*?---\s*/, '').replace(/[#>*_`\[\]]/g, '').replace(/\s+/g, ' ').trim();
    const m = s.match(/^.+?[。！？.!?](\s|$)/);
    const out = m ? m[0] : s;
    return out.length > (n || 80) ? out.slice(0, n || 80) + '…' : out;
  };
  U.plain = (md) => String(md || '').replace(/^---[\s\S]*?---\s*/, '').replace(/\[\[([^\]|]+)(\|[^\]]+)?\]\]/g, '$1').replace(/[#>*_`]/g, '').trim();

  /* [[雙向連結]]：支援 [[筆記]]、[[筆記|別名]]、[[筆記#段落]]、[[資料夾/筆記]] */
  U.wikiTarget = (t) => String(t || '').replace(/\\$/, '').split('|')[0].split('#')[0].split('^')[0].split('/').pop().replace(/\.md$/i, '').trim();
  U.wikilinks = (md) => {
    const out = [];
    String(md || '').replace(/!?\[\[([^\]]+)\]\]/g, (_, t) => { const x = U.wikiTarget(t.replace(/\\\|/g, '|')); if (x) out.push(x); return ''; });
    return [...new Set(out)];
  };

  /* 精簡 Markdown 渲染（先跳脫再轉換，安全），涵蓋 Obsidian 常用語法：
     callout（含可折疊）、表格、巢狀清單與待辦、mermaid、==標示==、%%註解%%、![[嵌入]]、<br>
     評注語法（僅在 U.md(src, { annot: true }) 時啟用）：
     ==原文==^[註解] → 文內懸浮方塊；^[註解]、[^id] → 上標註記 */
  let OPT = null;
  const NOTE = '((?:\\[\\[[^\\]]*\\]\\]|\\[[^\\]]*\\]|[^\\[\\]])*)';
  const IMG_EXT = /\.(png|jpe?g|gif|webp|svg|bmp|avif|heic)$/i;
  function annotPre(s, store) {
    s = s.replace(new RegExp('==([^=\\n]+?)==\\^\\[' + NOTE + '\\]', 'g'), (_, a, b) => (store.push(['m', a, b]), '\u0002' + (store.length - 1) + '\u0002'));
    s = s.replace(/\[\^([\w一-鿿-]+)\]/g, (all, id) => (OPT.fn && OPT.fn[id] != null ? (store.push(['f', id, OPT.fn[id]]), '\u0002' + (store.length - 1) + '\u0002') : all));
    s = s.replace(new RegExp('\\^\\[' + NOTE + '\\]', 'g'), (_, b) => (store.push(['f', '', b]), '\u0002' + (store.length - 1) + '\u0002'));
    return s;
  }
  function annotPost(s, store) {
    return s.replace(/\u0002(\d+)\u0002/g, (_, n) => {
      const it = store[+n];
      if (it[0] === 'm') return '<span class="ann-mark" tabindex="0" data-note="' + U.esc(it[2]) + '">' + inlineBase(it[1]) + '</span>';
      const label = it[1] || String(++OPT.count);
      return '<sup class="ann-fn" tabindex="0" data-note="' + U.esc(it[2]) + '">' + U.esc(label) + '</sup>';
    });
  }
  function inline(s) {
    if (!OPT || !OPT.annot) return inlineBase(s);
    const store = [];
    return annotPost(inlineBase(annotPre(s, store)), store);
  }
  const wl = (t, a, emb) => {
    t = t.replace(/\\$/, '');
    const target = U.wikiTarget(t);
    const label = (a || t.split('/').pop().replace(/\.md$/i, '').replace(/#\^?/, ' › ')).trim();
    if (emb && IMG_EXT.test(target)) return '<span class="emb-img">〔圖片：' + label + '〕</span>';
    return '<a class="wl' + (emb ? ' emb' : '') + '" data-act="wikilink" data-target="' + target + '">' + (emb ? '↪ ' : '') + label + '</a>';
  };
  function inlineBase(s) {
    const code = [];
    s = String(s).replace(/`([^`]+)`/g, (_, c) => (code.push(c), '\u0003' + (code.length - 1) + '\u0003'));
    s = s.replace(/\s\^[\w-]+\s*$/, '');
    s = U.esc(s);
    s = s.replace(/&lt;br\s*\/?&gt;/gi, '<br>');
    s = s.replace(/(!?)\[\[([^\]]+)\]\]/g, (_, bang, inner) => { inner = inner.replace(/\\\|/g, '|'); const k = inner.indexOf('|'); return wl(k < 0 ? inner : inner.slice(0, k), k < 0 ? '' : inner.slice(k + 1), !!bang); });
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, src) => '<span class="emb-img">〔圖片：' + (alt || src.split('/').pop()) + '〕</span>');
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');
    s = s.replace(/==([^=\n]+?)==/g, '<span class="ann-hl">$1</span>');
    s = s.replace(/\u0003(\d+)\u0003/g, (_, n) => '<code>' + U.esc(code[+n]) + '</code>');
    return s;
  }
  U.mdInline = (s) => inlineBase(s);
  U.md = (src, opts) => {
    const prev = OPT; OPT = opts ? Object.assign({ count: 0 }, opts) : null;
    try { return mdRender(src); } finally { OPT = prev; }
  };

  const indentOf = (l) => { const m = l.match(/^[ \t]*/)[0]; return m.replace(/\t/g, '    ').length; };
  const ITEM = /^\s*(?:[-*+]|\d+[.)])\s+/;
  function listBlock(lines, i) {
    const base = indentOf(lines[i]);
    const ordered = /^\s*\d+[.)]\s+/.test(lines[i]);
    const items = [];
    while (i < lines.length) {
      const l = lines[i];
      if (!l.trim()) {
        if (i + 1 < lines.length && ITEM.test(lines[i + 1]) && indentOf(lines[i + 1]) >= base) { i++; continue; }
        break;
      }
      const ind = indentOf(l);
      if (ITEM.test(l) && ind === base) { items.push({ text: [l.replace(ITEM, '')], sub: [] }); i++; continue; }
      if (ind > base && items.length) {
        if (ITEM.test(l)) { const r = listBlock(lines, i); items[items.length - 1].sub.push(r.html); i = r.i; continue; }
        items[items.length - 1].text.push(l.trim()); i++; continue;
      }
      break;
    }
    const html = items.map((it) => {
      let first = it.text[0], box = '';
      const t = first.match(/^\[([ xX])\]\s+/);
      if (t) { box = '<span class="task' + (t[1] === ' ' ? '' : ' done') + '">' + (t[1] === ' ' ? '☐' : '☑') + '</span> '; first = first.slice(t[0].length); }
      const rest = it.text.slice(1);
      const blocky = rest.some((x) => /^(>|```|~~~|\|)/.test(x));
      return '<li>' + box + (blocky ? inline(first) + mdRender(rest.join('\n')) : [first].concat(rest).map(inline).join('<br>')) + it.sub.join('') + '</li>';
    }).join('');
    return { html: ordered ? '<ol>' + html + '</ol>' : '<ul>' + html + '</ul>', i };
  }
  function splitRow(l) {
    let s = l.trim();
    if (s.startsWith('|')) s = s.slice(1);
    if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
    const cells = []; let cur = '', depth = 0;
    for (let k = 0; k < s.length; k++) {
      const ch = s[k];
      if (ch === '\\' && s[k + 1] === '|') { cur += depth ? '\\|' : '|'; k++; continue; }
      if (ch === '[' && s[k + 1] === '[') { depth++; cur += '[['; k++; continue; }
      if (ch === ']' && s[k + 1] === ']' && depth) { depth--; cur += ']]'; k++; continue; }
      if (ch === '|' && !depth) { cells.push(cur); cur = ''; continue; }
      cur += ch;
    }
    cells.push(cur);
    return cells.map((x) => x.trim());
  }
  const TABLE_SEP = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
  const CALLOUT_ICON = { note: '✎', abstract: '≡', summary: '≡', tldr: '≡', info: 'ℹ', todo: '☐', tip: '✦', hint: '✦', important: '❗', success: '✓', check: '✓', done: '✓', question: '?', help: '?', faq: '?', warning: '⚠', caution: '⚠', attention: '⚠', failure: '✕', fail: '✕', missing: '✕', danger: '⚡', error: '⚡', bug: '🐞', example: '◆', quote: '❝', cite: '❝' };
  const CALLOUT_LABEL = { note: '筆記', abstract: '摘要', summary: '摘要', tldr: '摘要', info: '資訊', todo: '待辦', tip: '提示', hint: '提示', important: '重要', success: '完成', check: '完成', done: '完成', question: '問題', help: '問題', faq: '問題', warning: '注意', caution: '注意', attention: '注意', failure: '失敗', fail: '失敗', missing: '缺漏', danger: '危險', error: '錯誤', bug: '錯誤', example: '例子', quote: '引文', cite: '引文' };
  const mdRender = (src) => {
    let text = String(src || '').replace(/\r\n?/g, '\n').replace(/%%[\s\S]*?%%/g, '');
    let fm = '';
    const m = text.match(/^---\n([\s\S]*?)\n---\s*\n?/);
    if (m) { fm = m[1]; text = text.slice(m[0].length); }
    const lines = text.split('\n');
    const out = [];
    let i = 0;
    while (i < lines.length) {
      const l = lines[i];
      const fence = l.match(/^\s*(```+|~~~+)\s*([\w-]*)/);
      if (fence) {
        const buf = []; i++;
        while (i < lines.length && !lines[i].trim().startsWith(fence[1])) buf.push(lines[i++]);
        i++;
        const lang = fence[2].toLowerCase();
        out.push(lang === 'mermaid' ? '<pre class="mermaid">' + U.esc(buf.join('\n')) + '</pre>' : '<pre><code' + (lang ? ' class="lang-' + lang + '"' : '') + '>' + U.esc(buf.join('\n')) + '</code></pre>');
        continue;
      }
      const h = l.match(/^(#{1,6})\s+(.*)/);
      if (h) { const lv = Math.min(6, h[1].length + (OPT && OPT.annot ? 0 : 1)); out.push('<h' + lv + '>' + inline(h[2].replace(/\s+#+\s*$/, '')) + '</h' + lv + '>'); i++; continue; }
      if (/^\s*>/.test(l)) {
        const buf = [];
        while (i < lines.length && /^\s*>/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ''));
        const co = buf[0].match(/^\[!([\w-]+)\]([+-]?)\s*(.*)$/);
        if (co) {
          const type = co[1].toLowerCase();
          const title = inline(co[3] || CALLOUT_LABEL[type] || co[1]);
          const body = buf.slice(1).join('\n').trim() ? mdRender(buf.slice(1).join('\n')) : '';
          const head = '<span class="co-ic">' + (CALLOUT_ICON[type] || '✎') + '</span>' + title;
          out.push(co[2]
            ? '<details class="callout co-' + U.esc(type) + '"' + (co[2] === '+' ? ' open' : '') + '><summary class="co-t">' + head + '</summary>' + body + '</details>'
            : '<div class="callout co-' + U.esc(type) + '"><div class="co-t">' + head + '</div>' + body + '</div>');
          continue;
        }
        out.push('<blockquote>' + mdRender(buf.join('\n')) + '</blockquote>'); continue;
      }
      if (/^\s*\|/.test(l) && i + 1 < lines.length && TABLE_SEP.test(lines[i + 1])) {
        const head = splitRow(l);
        const align = splitRow(lines[i + 1]).map((c) => (/^:-+:$/.test(c) ? 'center' : /-:$/.test(c) ? 'right' : ''));
        i += 2;
        const rows = [];
        while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(splitRow(lines[i++]));
        const cell = (tag, c, k) => '<' + tag + (align[k] ? ' style="text-align:' + align[k] + '"' : '') + '>' + inline(c) + '</' + tag + '>';
        out.push('<div class="tbl"><table><thead><tr>' + head.map((c, k) => cell('th', c, k)).join('') + '</tr></thead><tbody>' +
          rows.map((r) => '<tr>' + head.map((_, k) => cell('td', r[k] || '', k)).join('') + '</tr>').join('') + '</tbody></table></div>');
        continue;
      }
      if (ITEM.test(l)) { const r = listBlock(lines, i); out.push(r.html); i = r.i; continue; }
      if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { out.push('<hr>'); i++; continue; }
      if (!l.trim()) { i++; continue; }
      const buf = [];
      while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|\s*>|\s*```|\s*~~~|\s*(?:[-*+]|\d+[.)])\s|\s*\|)/.test(lines[i])) buf.push(inline(lines[i++]));
      if (!buf.length) { out.push('<p>' + inline(lines[i++]) + '</p>'); continue; }
      out.push('<p>' + (OPT && OPT.softWrap ? buf.reduce((a, b) => a + (/[　-鿿＀-￯]$/.test(a) && /^[　-鿿＀-￯]/.test(b) ? '' : ' ') + b) : buf.join('<br>')) + '</p>');
    }
    return (fm && !(OPT && OPT.noFm) ? '<pre class="fm">' + U.esc(fm) + '</pre>' : '') + out.join('');
  };

  /* Frontmatter：支援 key: value、[a, b]、以及多行「- 項目」清單 */
  U.parseFrontmatter = (src) => {
    const m = String(src || '').replace(/\r\n?/g, '\n').match(/^---\n([\s\S]*?)\n---/);
    const o = {};
    if (!m) return o;
    const unq = (x) => x.trim().replace(/^["']|["']$/g, '');
    let listKey = null;
    m[1].split('\n').forEach((ln) => {
      const li = ln.match(/^\s+-\s+(.*)$/) || (listKey && ln.match(/^-\s+(.*)$/));
      if (li && listKey) { o[listKey].push(unq(li[1])); return; }
      const k = ln.match(/^([\w一-鿿][\w一-鿿-]*):\s*(.*)$/);
      if (!k) { listKey = null; return; }
      let v = k[2].trim();
      if (v === '') { o[k[1]] = []; listKey = k[1]; return; }
      listKey = null;
      if (/^\[.*\]$/.test(v)) v = v.slice(1, -1).split(/,(?![^\[]*\]\])/).map(unq).filter(Boolean);
      else v = unq(v);
      o[k[1]] = v;
    });
    Object.keys(o).forEach((k) => { if (Array.isArray(o[k]) && !o[k].length) o[k] = ''; });
    return o;
  };

  /* Toast（Threads 為黑色極簡；Gmail 為深灰 snackbar） */
  /* Snackbar：可帶「復原」按鈕（Gmail 式） */
  U.toast = (msg, opts) => {
    opts = opts || {};
    let t = document.getElementById('toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.innerHTML = '<span></span>';
    t.firstChild.textContent = msg;
    if (opts.undo) {
      const b = document.createElement('button');
      b.className = 'toast-act';
      b.textContent = opts.label || '復原';
      b.addEventListener('click', () => { clearTimeout(t._h); t.className = ''; opts.undo(); });
      t.appendChild(b);
      const x = document.createElement('button');
      x.className = 'toast-x'; x.setAttribute('aria-label', '關閉'); x.textContent = '×';
      x.addEventListener('click', () => { clearTimeout(t._h); t.className = ''; if (opts.onClose) opts.onClose(); });
      t.appendChild(x);
    }
    t.className = 'show' + (opts.undo ? ' has-act' : '');
    clearTimeout(t._h);
    t._h = setTimeout(() => { t.className = ''; if (opts.onClose) opts.onClose(); }, opts.undo ? 6000 : 2400);
  };

  /* Gmail 式日期：今天顯示時間、今年顯示月日、更早顯示年月日 */
  U.fmtMailDate = (iso) => {
    if (!iso) return '';
    const d = new Date(iso), n = new Date();
    if (d.toDateString() === n.toDateString()) { const h = d.getHours(); return (h < 12 ? '上午' : '下午') + ((h % 12) || 12) + ':' + String(d.getMinutes()).padStart(2, '0'); }
    if (d.getFullYear() === n.getFullYear()) return (d.getMonth() + 1) + '月' + d.getDate() + '日';
    return d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate();
  };
  U.fmtFullDate = (iso) => {
    const d = new Date(iso), h = d.getHours();
    return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + (h < 12 ? '上午' : '下午') + ((h % 12) || 12) + ':' + String(d.getMinutes()).padStart(2, '0') + '（' + U.fmtRel(iso) + '）';
  };
  /* 依名字固定配色的頭像（Google 風格色票） */
  const AV = ['#1A73E8', '#D93025', '#188038', '#E37400', '#9334E6', '#007B83', '#C5221F', '#B06000', '#12B5CB', '#E52592', '#5F6368', '#3949AB'];
  U.avColor = (s) => { let h = 0; for (const c of String(s || '')) h = (h * 31 + c.codePointAt(0)) >>> 0; return AV[h % AV.length]; };
  /* Jmail 標誌：原創四色「J」 */
  U.jmailLogo = (size) => '<svg class="jm-logo" width="' + (size || 32) + '" height="' + (size || 32) + '" viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke-width="7" stroke-linecap="round">' +
    '<path d="M31.5 30 A10 10 0 0 1 21.5 40" stroke="#FBBC04"/><path d="M21.5 40 A10 10 0 0 1 11.5 30" stroke="#34A853"/>' +
    '<path d="M31.5 10 V30" stroke="#EA4335"/><path d="M15 9.5 H38" stroke="#4285F4"/></g></svg>';

  /* 內建確認對話框（沙盒不允許 confirm()） */
  U.confirm = (msg, okLabel) => new Promise((res) => {
    const wrap = document.createElement('div');
    wrap.className = 'dlg-back';
    wrap.innerHTML = '<div class="dlg" role="dialog" aria-modal="true"><p>' + U.esc(msg) + '</p><div class="dlg-btns"><button class="btn-text" data-r="0">取消</button><button class="btn-fill" data-r="1">' + U.esc(okLabel || '確定') + '</button></div></div>';
    document.body.appendChild(wrap);
    const done = (v) => { wrap.remove(); res(v); };
    wrap.addEventListener('click', (e) => {
      const b = e.target.closest('[data-r]');
      if (b) done(b.dataset.r === '1');
      else if (e.target === wrap) done(false);
    });
    wrap.querySelector('[data-r="1"]').focus();
  });

  /* 顯示一段可複製文字（剪貼簿被拒時的退路） */
  U.showText = (title, text) => {
    const wrap = document.createElement('div');
    wrap.className = 'dlg-back';
    wrap.innerHTML = '<div class="dlg dlg-wide" role="dialog" aria-modal="true"><h3>' + U.esc(title) + '</h3><textarea readonly class="dlg-text"></textarea><div class="dlg-btns"><button class="btn-fill" data-r="1">關閉</button></div></div>';
    wrap.querySelector('textarea').value = text;
    document.body.appendChild(wrap);
    const ta = wrap.querySelector('textarea'); ta.focus(); ta.select();
    wrap.addEventListener('click', (e) => { if (e.target.closest('[data-r]') || e.target === wrap) wrap.remove(); });
  };
  U.copy = async (text, okMsg) => {
    try { await navigator.clipboard.writeText(text); U.toast(okMsg || '已複製'); }
    catch (e) { U.showText('複製以下內容', text); }
  };

  U.hashHex = async (buf) => {
    try {
      const h = await crypto.subtle.digest('SHA-256', buf);
      return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
    } catch (e) {
      const u = new Uint8Array(buf); let h = 2166136261;
      for (let i = 0; i < u.length; i += 7) { h ^= u[i]; h = Math.imul(h, 16777619); }
      return 'fnv' + (h >>> 0).toString(16) + '_' + u.length;
    }
  };
  U.monogram = (s) => { const t = String(s || '?').trim(); return /^[A-Za-z]/.test(t) ? t[0].toUpperCase() : t[0] || '?'; };
})();
