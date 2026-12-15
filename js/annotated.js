/* 評注式 Markdown（ThreadRead Annotated Markdown）解析器
   規格見 README「附評注文本的匯入格式」。三種呈現：
   1. 文內懸浮方塊：==原文==^[註解]、^[註解]、[^id] + [^id]: 註解
   2. 評論卡（附在前一段之後）：> [!comment] 評論者 · 2024-03-02
   3. 回覆（進入讀書筆記串／思想鏈，巢狀＝分支）：> [!reply] 2024-03-02 標題 @「被引用的原文」 */
(function () {
  const U = R.u;
  const AN = (R.annot = {});

  AN.detect = (text) =>
    /^---\n[\s\S]*?\btype:\s*annotated\b[\s\S]*?\n---/.test(text) ||
    /^>\s*\[!(comment|reply)\]/im.test(text) ||
    /==[^=\n]+==\^\[/.test(text) ||
    /^\[\^[\w一-鿿-]+\]:/m.test(text);

  const DATE = /(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/;
  function header(rest) {
    let t = rest.trim(), date = null, quote = '';
    const d = t.match(DATE);
    if (d) { date = new Date(+d[1], +d[2] - 1, +d[3], d[4] ? +d[4] : 12, d[5] ? +d[5] : 0).toISOString(); t = t.replace(d[0], ''); }
    const q = t.match(/@[「“"](.+)[」”"]/);
    if (q) { quote = q[1].trim(); t = t.replace(q[0], ''); }
    const label = t.replace(/^[\s·|｜,，:-]+|[\s·|｜,，:-]+$/g, '').replace(/\s*[·|｜]\s*/g, ' · ').trim();
    return { date, quote, label };
  }

  /* 解析一個 callout 區塊（已去掉最外層的 ">"） */
  function parseCallout(lines) {
    const m = lines[0].match(/^\[!(\w+)\]([+-]?)\s*(.*)$/);
    const node = Object.assign({ type: m[1].toLowerCase(), folded: m[2] === '-', own: [], children: [] }, header(m[3] || ''));
    let i = 1;
    while (i < lines.length) {
      if (/^>/.test(lines[i])) {
        const block = [];
        while (i < lines.length && /^>/.test(lines[i])) block.push(lines[i++].replace(/^>\s?/, ''));
        if (/^\[!\w+\]/.test(block[0])) node.children.push(parseCallout(block));
        else node.own.push(...block.map((b) => '> ' + b));
      } else node.own.push(lines[i++]);
    }
    node.text = node.own.join('\n').trim();
    return node;
  }

  function commentHtml(c, opts) {
    const who = c.label || opts.annotator || '評注者';
    return '<div class="ann-c"><div class="ann-c-h"><span class="ann-av">' + U.esc(U.monogram(who)) + '</span><b>' + U.esc(who) + '</b>' + (c.date ? '<small>' + U.esc(U.localDate(c.date)) + '</small>' : '') + '</div>' +
      (c.quote ? '<div class="ann-c-q">「' + U.esc(c.quote) + '」</div>' : '') +
      '<div class="ann-c-b">' + U.md(c.text, { annot: true, softWrap: true, fn: opts.fn }) + '</div>' +
      c.children.map((k) => commentHtml(k, opts)).join('') + '</div>';
  }

  function chapter(text, spine, ctx) {
    // 1. 註腳定義
    const fn = Object.assign({}, ctx.globalFn);
    const lines = text.split('\n');
    const keep = [];
    for (let i = 0; i < lines.length; i++) {
      const d = lines[i].match(/^\[\^([\w一-鿿-]+)\]:\s?(.*)$/);
      if (!d) { keep.push(lines[i]); continue; }
      const buf = [d[2]];
      while (i + 1 < lines.length && /^( {2,}|\t)\S/.test(lines[i + 1])) buf.push(lines[++i].trim());
      fn[d[1]] = buf.join(' ');
    }
    // 2. callout：評論 → 佔位符；回覆 → 抽出成筆記
    const body = [], comments = [];
    for (let i = 0; i < keep.length; i++) {
      if (/^>\s*\[!(comment|reply)\]/i.test(keep[i])) {
        const block = [];
        while (i < keep.length && /^>/.test(keep[i])) block.push(keep[i++].replace(/^>\s?/, ''));
        i--;
        const node = parseCallout(block);
        if (node.type === 'comment') { comments.push(node); body.push('', '\u0001C' + (comments.length - 1) + '\u0001', ''); ctx.stats.comments += 1 + countKids(node); }
        else { node.spine = spine; ctx.replies.push(node); ctx.stats.replies += 1 + countKids(node); }
        continue;
      }
      body.push(keep[i]);
    }
    const src = body.join('\n');
    ctx.stats.floats += (src.match(/\^\[|\[\^[\w一-鿿-]+\](?!:)/g) || []).length;
    let html = U.md(src, { annot: true, softWrap: true, fn });
    html = html.replace(/<p>\u0001C(\d+)\u0001<\/p>/g, (_, n) => '<aside class="ann-comment">' + commentHtml(comments[+n], { annotator: ctx.annotator, fn }) + '</aside>');
    const h = text.match(/^#{1,2}\s+(.+)$/m);
    return { title: h ? h[1].replace(/[=^]|\[\^[^\]]*\]|\^\[[^\]]*\]/g, '').trim() : ctx.fallback, html };
  }
  const countKids = (n) => n.children.reduce((a, k) => a + 1 + countKids(k), 0);

  AN.parse = (src, fallbackTitle) => {
    src = String(src).replace(/\r\n?/g, '\n');
    const fm = U.parseFrontmatter(src);
    let body = src.replace(/^---\n[\s\S]*?\n---\s*\n?/, '');
    const ctx = { replies: [], stats: { comments: 0, floats: 0, replies: 0 }, annotator: fm.annotator || '', fallback: fm.title || fallbackTitle, globalFn: {} };
    // 依一級標題切章；若只有一個（或沒有）一級標題，改依二級標題切
    const h1 = (body.match(/^#\s+/gm) || []).length;
    const splitRe = h1 >= 2 ? /\n(?=#\s)/ : /\n(?=##?\s)/;
    // 文件開頭、第一個標題前的回覆與註腳屬於第 1 章
    let parts = ('\n' + body).split(splitRe).map((p) => p.replace(/^\n/, '')).filter((p) => p.trim());
    if (parts.length > 1 && !/^#/.test(parts[0])) { parts[1] = parts[0] + '\n\n' + parts[1]; parts.shift(); }
    // 收集所有章節共用的註腳定義（例如全部寫在文末）
    body.replace(/^\[\^([\w一-鿿-]+)\]:\s?(.*)$/gm, (_, id, t) => { ctx.globalFn[id] = t; return ''; });
    const chapters = parts.map((p, i) => chapter(p, i, ctx)).filter((c) => c.html.replace(/<[^>]+>/g, '').trim() || /ann-comment/.test(c.html));
    return { meta: fm, chapters: chapters.length ? chapters : [{ title: ctx.fallback, html: '<p></p>' }], replies: ctx.replies, stats: ctx.stats };
  };

  /* 把解析出的回覆寫成筆記節點（巢狀 = 次級分支）；@「原文」會在書中建立劃線 */
  AN.importReplies = (doc, replies, chapters) => {
    const A = R.A;
    let seq = 0;
    const base = Date.now() - replies.length * 60000;
    const walk = (node, parentId) => {
      let hlId;
      if (node.quote) {
        const plain = (c) => c.html.replace(/<aside[\s\S]*?<\/aside>/g, '').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
        let sp = chapters.findIndex((c) => plain(c).includes(node.quote));
        if (sp < 0) sp = node.spine || 0;
        const ch = chapters[sp] || chapters[0];
        const h = A.addHighlight({ bookId: doc.id, spine: sp, cfiRange: '', chapterTitle: ch.title, quotedText: node.quote, color: 'yellow', createdAt: node.date || new Date(base + seq * 1000).toISOString() });
        hlId = h.id;
      }
      const content = (node.label ? '**' + node.label + '**\n\n' : '') + (node.text || '');
      const n = A.addNote({ bookId: doc.id, parentNoteId: parentId, highlightId: hlId, contentMarkdown: content || '（空白回覆）', createdAt: node.date || new Date(base + seq++ * 60000).toISOString() });
      node.children.forEach((k) => walk(k, n.id));
    };
    replies.forEach((r) => walk(r, null));
  };
})();
