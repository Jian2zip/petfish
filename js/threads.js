/* 模式 B：ThreadRead 動態牆（極簡單色社群介面）置中單欄殼層 */
(function () {
  const U = R.u, S = R.S, A = R.A, ic = R.ic, esc = U.esc, V = R.v;
  const T = (R.threads = {});
  const t = () => S.ui.t;

  T.render = () => {
    const ui = t();
    const view = ui.view;
    return '<div class="t-app">' + rail() + mnav() +
      '<main class="t-main" ><div class="t-col">' +
      '<div class="t-mlogo" title="ThreadRead"><button class="t-ib t-mbtn" data-act="t-view" data-v="graph" title="知識圖譜">' + ic('graph', 22) + '</button>' + R.logo.social(30) + '<button class="t-ib t-mbtn" data-act="mode" data-mode="gmail" title="切換至 Jmail">' + ic('swap', 22) + '</button></div>' +
      (view === 'search' ? searchView() : view === 'bookmarks' ? bookmarksView() : view === 'graph' ? graphView() : view === 'profile' ? profileView() : feedView()) +
      '</div></main>' +
      (ui.readerOpen && S.open.docId ? readerOverlay() : '') +
      (ui.modal ? composeModal() : '') + '</div>';
  };

  function rail() {
    const b = (k, icon, label, act) => '<button class="t-rail-btn' + (t().view === k ? ' on' : '') + (k === 'compose' ? ' compose' : '') + '" data-act="' + (act || 't-view') + '" data-v="' + k + '" title="' + label + '">' + ic(icon, 24) + '</button>';
    return '<aside class="t-rail"><button class="t-logo" data-act="t-view" data-v="feed" title="ThreadRead 首頁">' + R.logo.social(34) + '</button>' +
      '<div class="t-rail-mid">' + b('feed', 'home', '首頁') + b('search', 'search', '搜尋（/）') + b('compose', 'plus', '建立串文（c）', 't-compose') + b('bookmarks', 'bookmark', '書籤') + b('graph', 'graph', '知識圖譜') + b('profile', 'user', '個人檔案') + '</div>' +
      '<div class="t-rail-bot"><button class="t-rail-btn t-tier" data-act="menu" data-menu="tierpop" title="字級 A- / A / A+">' + '<span class="t-aa">' + ({ sm: 'A-', md: 'A', lg: 'A+' })[S.prefs.fontSizeTier] + '</span></button>' +
      '<button class="t-rail-btn" data-act="mode" data-mode="gmail" title="切換至 Jmail（Ctrl+Shift+U）">' + ic('swap', 22) + '</button></div></aside>';
  }
  /* 手機版：浮動圓角膠囊導覽（首頁、搜尋、建立、按讚、個人） */
  function mnav() {
    const v = t().view;
    const b = (k, inner, label, act) => '<button class="t-mn-btn' + (v === k ? ' on' : '') + (k === 'compose' ? ' plus' : '') + '" data-act="' + (act || 't-view') + '" data-v="' + k + '" title="' + label + '" aria-label="' + label + '">' + inner + '</button>';
    return '<nav class="t-mnav" aria-label="主要導覽">' + b('feed', ic('home', 24), '首頁') + b('search', ic('search', 24), '搜尋') + b('compose', ic('plus', 26), '建立串文', 't-compose') + b('bookmarks', ic('heart', 24), '已按讚') + b('profile', meAv('mn'), '個人檔案') + '</nav>';
  }
  const me = () => A.profile();
  const meAv = (cls) => '<span class="av me ' + (cls || '') + '">' + esc(U.monogram(me().name)) + '</span>';

  /* ---------- Feed ---------- */
  function feedView() {
    const ui = t();
    let list = S.docs.filter((d) => d.status !== 'draft' && (ui.tab === 'pinned' ? d.isStarred : d.status === 'inbox'));
    if (ui.filterDoc) list = list.filter((d) => d.id === ui.filterDoc);
    if (ui.filterTag) list = list.filter((d) => d.tagIds.includes(ui.filterTag));
    const fl = ui.filterDoc ? A.doc(ui.filterDoc) && A.doc(ui.filterDoc).title.split('：')[0] : ui.filterTag ? (A.tag(ui.filterTag) || {}).name : '';
    return '<div class="t-tabs"><button class="t-tab' + (ui.tab === 'stream' ? ' on' : '') + '" data-act="t-tab" data-tab="stream">為你推薦</button><button class="t-tab' + (ui.tab === 'pinned' ? ' on' : '') + '" data-act="t-tab" data-tab="pinned">已按讚</button>' +
      '<button class="t-filter' + (fl ? ' on' : '') + '" data-act="menu" data-menu="tfilter" title="依書籍 / 標籤篩選">' + ic('filter', 16) + (fl ? '<span>' + esc(fl) + '</span>' : '') + '</button></div>' +
      '<button class="t-composer" data-act="t-compose">' + meAv() + '<span><b class="t-name">' + esc(me().name) + '</b><br>有什麼新鮮事？</span><span class="t-post sm">發佈</span></button>' +
      (list.length ? list.map(thread).join('') : '<div class="t-empty"><p>' + (ui.tab === 'pinned' ? '還沒有按讚的串文。點愛心或點兩下貼文就會收進這裡。' : '目前沒有新的串文。') + '</p></div>');
  }

  function thread(d) {
    const top = A.topNotes(d.id);
    return '<article class="t-thread">' + rootNode(d, top.length > 0) + top.map((n, i) => noteNode(n, d, i < top.length - 1)).join('') + '</article>';
  }

  function avatarFor(d) {
    if (d.isNote) return meAv();
    if (d.coverUrl) return '<span class="av img"><img src="' + esc(d.coverUrl) + '" alt=""></span>';
    return '<span class="av mono">' + esc(U.monogram(d.author)) + '</span>';
  }
  function pill(d) {
    const tg = d.tagIds.map((x) => A.tag(x)).filter(Boolean)[0];
    return tg ? '<button class="t-pill" data-act="t-filter-tag" data-id="' + tg.id + '">' + esc(tg.name) + '</button>' : '';
  }
  function actions(kind, id, on, extra) {
    const n = (v) => (v ? '<span>' + v + '</span>' : '');
    const replies = extra && extra.replies != null ? extra.replies : kind === 'note' ? A.children(id).length : 0;
    const likes = (on ? 1 : 0) + (kind === 'root' ? A.docNotes(id).filter((x) => x.isResonated).length : 0);
    return '<div class="t-acts">' +
      '<button class="t-act' + (on ? ' on' : '') + '" data-act="' + (kind === 'root' ? 'star' : 'resonate') + '" data-id="' + id + '" title="' + (on ? '收回讚' : '讚') + '" aria-pressed="' + !!on + '">' + ic('heart', 18) + n(likes) + '</button>' +
      '<button class="t-act" data-act="t-reply" data-kind="' + kind + '" data-id="' + id + '" title="回覆">' + ic('reply', 18) + n(replies) + '</button>' +
      '<button class="t-act" data-act="t-repost" data-kind="' + kind + '" data-id="' + id + '" title="轉發（引用）">' + ic('repost', 18) + n(A.reposts(kind, id)) + '</button>' +
      '<button class="t-act" data-act="t-export" data-kind="' + kind + '" data-id="' + id + '" title="分享（複製 Markdown）">' + ic('share', 18) + '</button></div>';
  }

  function quoteCard(d, h) {
    const quote = h ? h.quotedText : d.excerptSummary;
    const chap = h ? h.chapterTitle + (h.pageLabel ? ' · ' + h.pageLabel : '') : d.progressPercent > 0 ? '上次讀到 ' + Math.round(d.progressPercent) + '%' : d.source || '';
    return '<div class="t-qcard" data-act="t-open" data-id="' + d.id + '"' + (h ? ' data-hl="' + h.id + '"' : '') + ' tabindex="0">' +
      '<div class="t-qc-h"><b>' + esc(d.title) + '</b><span class="t-badge">' + d.format.toUpperCase() + '</span></div>' +
      (chap ? '<div class="t-qc-sub">' + esc(chap) + '</div>' : '') +
      '<blockquote class="t-qc-q">' + esc(quote) + '</blockquote>' +
      '<div class="t-qc-f"><span>' + (d.progressPercent ? Math.round(d.progressPercent) + '% · ' : '') + U.fmtMinShort(d.estimatedMinutes) + '</span><span class="t-open">開啟閱讀</span></div></div>';
  }
  function noteQuoteCard(q) {
    if (!q) return '';
    const d = A.doc(q.docId); if (!d) return '';
    if (q.hlId) { const h = A.hl(q.hlId); if (h) return quoteCard(d, h); }
    if (q.noteId) {
      const n = A.note(q.noteId);
      if (n) return '<div class="t-qcard" data-act="t-open" data-id="' + d.id + '" tabindex="0"><div class="t-qc-h"><b>' + esc(me().name) + '</b><span class="t-qc-sub inline">於《' + esc(d.title.split('：')[0]) + '》的筆記</span></div><div class="t-qc-note">' + esc(U.plain(n.contentMarkdown)) + '</div></div>';
    }
    return quoteCard(d, A.docHls(d.id).slice(-1)[0]);
  }

  function rootNode(d, line) {
    const hls = A.docHls(d.id);
    const latest = hls.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    const lead = d.isNote ? '<div class="t-text md">' + U.md(d.noteBody) + '</div>' : '<div class="t-text">' + esc(d.excerptSummary || '') + '</div>';
    return '<div class="t-node root' + (line ? ' line' : '') + '"><div class="t-axis">' + avatarFor(d) + '</div><div class="t-body" data-like="root:' + d.id + '">' +
      '<div class="t-head"><b class="t-name">' + esc(d.isNote ? me().name : d.author) + '</b>' + pill(d) + '<span class="flex1"></span><span class="t-meta" title="' + esc(new Date(d.updatedAt || d.createdAt || Date.now()).toLocaleString('zh-TW')) + '">' + U.fmtAgoShort(d.updatedAt || d.createdAt) + '</span>' +
      '<button class="t-more" data-act="menu" data-menu="tmore" data-id="' + d.id + '" title="更多">' + ic('more', 18) + '</button></div>' +
      lead + (d.isNote ? noteQuoteCard(d.quote) : quoteCard(d, latest)) +
      actions('root', d.id, d.isStarred, { replies: A.docNotes(d.id).length }) + '</div></div>';
  }

  function noteNode(n, d, line) {
    const h = n.highlightId ? A.hl(n.highlightId) : null;
    const kids = A.children(n.id);
    return '<div class="t-node' + (line || kids.length ? ' line' : '') + '"><div class="t-axis">' + meAv() + '</div><div class="t-body" data-like="note:' + n.id + '">' +
      '<div class="t-head"><b class="t-name">' + esc(me().name) + '</b><span class="t-meta">' + U.fmtAgoShort(n.createdAt) + '</span><span class="flex1"></span><button class="t-more" data-act="del-note" data-id="' + n.id + '" title="刪除">' + ic('x', 16) + '</button></div>' +
      (h ? '<button class="t-mini-q" data-act="t-open" data-id="' + d.id + '" data-hl="' + h.id + '">' + esc(h.quotedText) + '</button>' : '') +
      '<div class="t-text md note">' + U.md(n.contentMarkdown) + '</div>' +
      actions('note', n.id, n.isResonated) +
      (kids.length ? branch(n, kids, d) : '') + '</div></div>';
  }
  const arc = '<svg class="t-arc" width="58" height="30" viewBox="0 0 58 30" aria-hidden="true"><path d="M2 0 V8 Q2 22 16 22 H40" stroke="#E5E5E5" stroke-width="2" fill="none"/></svg>';
  function branch(n, kids, d) {
    const exp = t().expanded.includes(n.id) || kids.length === 1;
    if (!exp) return '<button class="t-branch-toggle" data-act="t-expand" data-id="' + n.id + '">' + arc + '<span class="av-stack">' + kids.slice(0, 2).map(() => meAv('xs')).join('') + '</span>查看另外 ' + kids.length + ' 則回覆</button>';
    return '<div class="t-branch">' + kids.map((k) => '<div class="t-bnode">' + arc + '<div class="t-axis">' + meAv('sm') + '</div><div class="t-body" data-like="note:' + k.id + '">' +
      '<div class="t-head"><b class="t-name">' + esc(me().name) + '</b><span class="t-meta">' + U.fmtAgoShort(k.createdAt) + '</span><span class="flex1"></span><button class="t-more" data-act="del-note" data-id="' + k.id + '" title="刪除">' + ic('x', 16) + '</button></div>' +
      '<div class="t-text md note">' + U.md(k.contentMarkdown) + '</div>' + actions('note', k.id, k.isResonated) +
      (A.children(k.id).length ? branch(k, A.children(k.id), d) : '') + '</div></div>').join('') +
      (kids.length > 1 ? '<button class="t-branch-toggle less" data-act="t-expand" data-id="' + n.id + '">隱藏回覆</button>' : '') + '</div>';
  }

  /* ---------- Search ---------- */
  function searchView() {
    const q = t().searchQ.trim().toLowerCase();
    let res = '';
    if (q) {
      const docs = S.docs.filter((d) => d.status !== 'draft' && (d.title + d.author + (d.excerptSummary || '') + (d.noteBody || '')).toLowerCase().includes(q));
      const hls = S.highlights.filter((h) => h.quotedText.toLowerCase().includes(q));
      const notes = S.notes.filter((n) => n.contentMarkdown.toLowerCase().includes(q));
      res = sec('串文', docs.map((d) => '<button class="t-res" data-act="t-open" data-id="' + d.id + '">' + avatarFor(d) + '<span><b>' + esc(d.title) + '</b><small>' + esc(d.author) + ' · ' + U.fmtMinShort(d.estimatedMinutes) + '</small></span></button>')) +
        sec('劃線金句', hls.map((h) => '<button class="t-res" data-act="t-open" data-id="' + h.bookId + '" data-hl="' + h.id + '"><span class="t-res-q">「' + esc(h.quotedText) + '」<small>' + esc((A.doc(h.bookId) || {}).title || '') + '</small></span></button>')) +
        sec('回覆', notes.map((n) => '<button class="t-res" data-act="t-focus" data-id="' + n.bookId + '">' + meAv('sm') + '<span>' + esc(U.firstSentence(n.contentMarkdown, 90)) + '<small>' + esc((A.doc(n.bookId) || {}).title || '') + '</small></span></button>'));
      if (!docs.length && !hls.length && !notes.length) res = '<div class="t-empty"><p>找不到「' + esc(t().searchQ) + '」</p></div>';
    }
    return '<div class="t-page-h"><h2>搜尋</h2></div><div class="t-search">' + ic('search', 18) + '<input id="t-sq" data-input="tsearch" placeholder="搜尋" aria-label="搜尋書名、作者、劃線金句與筆記" value="' + esc(t().searchQ) + '" autocomplete="off"></div>' + res;
  }
  const sec = (title, items) => (items.length ? '<div class="t-sec">' + title + '<span>' + items.length + '</span></div>' + items.join('') : '');

  /* ---------- 個人檔案：串文 / 回覆 / 轉發 ---------- */
  function profileView() {
    const p = me(), tab = t().pfTab || 'threads';
    const mine = S.docs.filter((d) => d.isNote && d.status !== 'draft');
    const reposts = mine.filter((d) => d.quote);
    const replies = S.notes.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const books = S.docs.filter((d) => !d.isNote && !d.vault).length;
    const tb = (k, l) => '<button class="t-tab' + (tab === k ? ' on' : '') + '" data-act="pf-tab" data-tab="' + k + '">' + l + '</button>';
    let body;
    if (tab === 'replies') body = replies.length ? replies.map((n) => { const d = A.doc(n.bookId); return d ? '<div class="t-thread"><div class="t-node"><div class="t-axis">' + meAv() + '</div><div class="t-body" data-like="note:' + n.id + '"><div class="t-head"><b class="t-name">' + esc(p.name) + '</b><span class="t-meta">' + U.fmtAgoShort(n.createdAt) + '</span></div><button class="t-replying" data-act="t-focus" data-id="' + d.id + '">回覆 ' + esc(d.isNote ? p.name : d.author) + '・《' + esc(d.title.split('：')[0]) + '》</button><div class="t-text md note">' + U.md(n.contentMarkdown) + '</div>' + actions('note', n.id, n.isResonated) + '</div></div></div>' : ''; }).join('') : '<div class="t-empty"><p>你還沒有回覆過任何串文。</p></div>';
    else { const list = tab === 'reposts' ? reposts : mine; body = list.length ? list.map(thread).join('') : '<div class="t-empty"><p>' + (tab === 'reposts' ? '你還沒有轉發過任何內容。' : '你還沒有發佈任何串文。') + '</p></div>'; }
    return '<section class="t-profile"><div class="t-pf-top"><div><h2>' + esc(p.name) + '</h2><div class="t-pf-handle">@' + esc(p.handle) + '</div></div><span class="av me t-pf-av">' + esc(U.monogram(p.name)) + '</span></div>' +
      (p.bio ? '<p class="t-pf-bio">' + esc(p.bio) + '</p>' : '') +
      '<div class="t-pf-stats">' + books + ' 本書 · ' + S.highlights.length + ' 則劃線 · ' + S.notes.length + ' 則回覆</div>' +
      '<div class="t-pf-btns"><button class="t-pf-btn" data-act="pf-edit">編輯個人檔案</button><button class="t-pf-btn" data-act="set-export">匯出全部筆記</button></div></section>' +
      '<div class="t-tabs t-pf-tabs">' + tb('threads', '串文') + tb('replies', '回覆') + tb('reposts', '轉發') + '</div>' + body;
  }

  /* ---------- Bookmarks ---------- */
  function bookmarksView() {
    const notes = S.notes.filter((n) => n.isResonated).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const books = S.docs.filter((d) => d.isStarred && d.status !== 'draft');
    return '<div class="t-page-h"><h2>書籤</h2><p>按讚的回覆與書籍</p></div>' +
      sec('按讚的回覆', notes.map((n) => { const d = A.doc(n.bookId); return '<div class="t-bm"><div class="t-bm-src" data-act="t-focus" data-id="' + n.bookId + '">' + esc(d ? d.title : '') + '</div><div class="t-text md note">' + U.md(n.contentMarkdown) + '</div>' + actions('note', n.id, true) + '</div>'; })) +
      sec('按讚的書', books.map((d) => '<button class="t-res" data-act="t-open" data-id="' + d.id + '">' + avatarFor(d) + '<span><b>' + esc(d.title) + '</b><small>' + esc(d.author) + ' · ' + Math.round(d.progressPercent || 0) + '%</small></span></button>')) +
      (!notes.length && !books.length ? '<div class="t-empty"><p>點任一串文的愛心，或點兩下貼文，就會收進這裡。</p></div>' : '');
  }

  /* ---------- Knowledge Graph ---------- */
  function graphView() {
    const all = S.docs.filter((d) => d.status !== 'draft');
    const gt = t().graphTag || '';
    const pool = gt ? all.filter((d) => d.tagIds.includes(gt)) : all;
    const CAP = 140;
    const docs = pool.length > CAP ? pool.map((d) => [d, A.degree(d.id)]).sort((a, b) => b[1] - a[1]).slice(0, CAP).map((x) => x[0]) : pool;
    const inSet = new Set(docs.map((d) => d.id));
    const edges = [], seen = new Set();
    docs.forEach((d) => A.outLinks(d.id).forEach((x) => { if (!inSet.has(x.id)) return; const key = d.id < x.id ? d.id + '|' + x.id : x.id + '|' + d.id; if (!seen.has(key)) { seen.add(key); edges.push([d.id, x.id]); } }));
    const tagBar = '<div class="t-graph-tags"><button class="fchip' + (gt ? '' : ' on') + '" data-act="t-graph-tag" data-id="">全部</button>' +
      S.tags.filter((tg) => all.some((d) => d.tagIds.includes(tg.id))).map((tg) => '<button class="fchip' + (gt === tg.id ? ' on' : '') + '" data-act="t-graph-tag" data-id="' + tg.id + '">' + esc(tg.name) + '</button>').join('') + '</div>' +
      (pool.length > CAP ? '<p class="t-graph-note">節點較多，僅顯示連結最多的 ' + CAP + ' 篇（共 ' + pool.length + ' 篇）；選擇主題可縮小範圍。</p>' : '');
    const big = docs.length > 40;
    const W = 620, H = big ? 620 : 440;
    const key = docs.map((d) => d.id).join() + '|' + edges.length + '|' + H;
    const pos = layoutCache.key === key ? layoutCache.pos : (layoutCache = { key, pos: layout(docs, edges, W, H, big) }).pos;
    const degOf = new Map();
    edges.forEach(([a, b]) => { degOf.set(a, (degOf.get(a) || 0) + 1); degOf.set(b, (degOf.get(b) || 0) + 1); });
    const deg = (id) => degOf.get(id) || 0;
    const labelled = new Set(docs.slice().sort((a, b) => deg(b.id) - deg(a.id)).slice(0, big ? 30 : docs.length).map((d) => d.id));
    const svg = '<svg class="t-graph' + (big ? ' big' : '') + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="雙向連結圖譜">' +
      edges.map((e) => '<line x1="' + pos[e[0]].x + '" y1="' + pos[e[0]].y + '" x2="' + pos[e[1]].x + '" y2="' + pos[e[1]].y + '"/>').join('') +
      docs.map((d) => { const p = pos[d.id], r = big ? 3 + Math.min(9, Math.sqrt(deg(d.id)) * 1.6) : 6 + Math.min(14, A.docHls(d.id).length * 2 + A.docNotes(d.id).length + deg(d.id) * 2); const head = d.title.split(/[：:—]/)[0].trim(); const lbl = /^[\x00-\x7F]/.test(head) ? (head.length > 22 ? head.slice(0, 21) + '…' : head) : head.slice(0, 12);
        return '<g class="gn-node' + (d.isNote ? ' note' : '') + '" data-act="t-open" data-id="' + d.id + '"><title>' + esc(d.title) + '</title><circle cx="' + p.x + '" cy="' + p.y + '" r="' + r.toFixed(1) + '"/>' + (labelled.has(d.id) ? '<text x="' + p.x + '" y="' + (p.y + r + 12) + '" text-anchor="middle">' + esc(lbl) + '</text>' : '') + '</g>'; }).join('') + '</svg>';
    const hl = S.highlights.length, nt = S.notes.length, res = S.notes.filter((n) => n.isResonated).length;
    const mins = Math.round(S.docs.reduce((a, d) => a + (d.estimatedMinutes || 0) * (d.progressPercent || 0) / 100, 0));
    const done = S.docs.filter((d) => d.status === 'archived' || d.progressPercent >= 100).length;
    const stat = (n, l) => '<div class="t-stat"><b>' + n + '</b><span>' + l + '</span></div>';
    const tagRows = S.tags.map((tg) => ({ tg, n: S.docs.filter((d) => d.tagIds.includes(tg.id)).length })).filter((r) => r.n);
    const maxN = Math.max(1, ...tagRows.map((r) => r.n));
    return '<div class="t-page-h"><h2>知識圖譜</h2><p>' + docs.length + ' 個節點 · ' + edges.length + ' 條雙向連結</p></div>' + tagBar + svg +
      '<div class="t-stats">' + stat(all.filter((d) => !d.isNote && !d.vault).length, '書目文獻') + stat(all.filter((d) => d.vault).length, 'Obsidian 筆記') + stat(hl, '劃線金句') + stat(nt, '思想鏈筆記') + stat(res, '核心洞見') + stat(U.fmtMin(mins), '累計閱讀') + stat(done, '已讀完') + '</div>' +
      '<div class="t-sec">主題分布</div><div class="t-bars">' + tagRows.map((r) => '<div class="t-bar"><span>' + esc(r.tg.name) + '</span><i style="width:' + (r.n / maxN) * 100 + '%"></i><b>' + r.n + '</b></div>').join('') + '</div>';
  }
  let layoutCache = { key: '' };
  function layout(nodes, edges, W, H, big) {
    const REP = big ? 700 : 2600, SPRING = big ? 55 : 120, ITER = big ? 160 : 220, PAD = big ? 20 : 50;
    const pos = {};
    const n = nodes.length;
    nodes.forEach((d, i) => { const a = (i / n) * Math.PI * 2; pos[d.id] = { x: W / 2 + Math.cos(a) * W * 0.32, y: H / 2 + Math.sin(a) * H * 0.32, vx: 0, vy: 0 }; });
    for (let it = 0; it < ITER; it++) {
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
        const a = pos[nodes[i].id], b = pos[nodes[j].id];
        let dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy + 0.01;
        const f = REP / d2, dist = Math.sqrt(d2);
        a.vx += (dx / dist) * f; a.vy += (dy / dist) * f; b.vx -= (dx / dist) * f; b.vy -= (dy / dist) * f;
      }
      edges.forEach(([x, y]) => {
        const a = pos[x], b = pos[y];
        const dx = b.x - a.x, dy = b.y - a.y, dist = Math.sqrt(dx * dx + dy * dy) || 1, f = (dist - SPRING) * 0.02;
        a.vx += (dx / dist) * f; a.vy += (dy / dist) * f; b.vx -= (dx / dist) * f; b.vy -= (dy / dist) * f;
      });
      nodes.forEach((d) => {
        const p = pos[d.id];
        p.vx += (W / 2 - p.x) * 0.004; p.vy += (H / 2 - p.y) * 0.004;
        p.x = U.clamp(p.x + p.vx * 0.5, PAD, W - PAD); p.y = U.clamp(p.y + p.vy * 0.5, PAD, H - PAD);
        p.vx *= 0.6; p.vy *= 0.6;
      });
    }
    Object.values(pos).forEach((p) => { p.x = Math.round(p.x); p.y = Math.round(p.y); });
    return pos;
  }

  /* ---------- 全屏極簡 EPUB 閱讀覆蓋層 ---------- */
  function readerOverlay() {
    const d = A.doc(S.open.docId); if (!d) return '';
    const src = R.reader.src, sp = R.reader.spine, p = Math.round(R.reader.progress());
    return '<div class="t-reader" role="dialog" aria-label="閱讀器">' +
      '<div class="t-rd-top"><button class="t-ib" data-act="close-doc" title="關閉（Esc）">' + ic('x', 22) + '</button>' +
      '<button class="t-ib' + (t().tocOpen ? ' on' : '') + '" data-act="t-toc" title="目錄">' + ic('toc', 20) + '</button>' +
      '<div class="t-rd-title"><b>' + esc(d.title) + '</b><small>' + esc(src ? src.titleOf(sp) : '') + '</small></div>' +
      '<div class="t-rd-r">' + V.tierSeg('mono') + '<button class="t-ib" data-act="menu" data-menu="prefs" title="護眼底色與翻頁">' + ic('type', 20) + '</button></div></div>' +
      '<div class="t-rd-body">' + (t().tocOpen ? '<aside class="t-toc">' + R.gmail.tocPanel() + '</aside>' : '') + '<div id="reader-host" class="reader-host"></div></div>' +
      '<div class="t-rd-bot"><button class="t-ib" data-act="rd-prev" ' + (sp > 0 ? '' : 'disabled') + ' title="上一章">' + ic('left', 20) + '</button>' +
      '<div class="t-rd-prog"><i data-rd-bar style="width:' + p + '%"></i></div><span class="t-rd-pct" data-rd-progress>' + p + '%</span>' +
      (S.prefs.readingFlow === 'paginated' ? '<span class="t-rd-pct" data-rd-page>' + R.reader.pageInfo() + '</span>' : '') +
      '<button class="t-ib" data-act="rd-next" ' + (src && sp < src.spineCount - 1 ? '' : 'disabled') + ' title="下一章">' + ic('right', 20) + '</button></div></div>';
  }
  T.readerBefore = (d) => '<div class="t-rd-head">' + esc(d.author) + '</div>';

  /* ---------- 置中撰寫視窗 ---------- */
  function composeModal() {
    const dr = S.drafts.compose;
    const rt = dr.replyTo;
    let ctx = '';
    if (rt) {
      const d = A.doc(rt.docId), n = rt.noteId ? A.note(rt.noteId) : null;
      if (d) ctx = '<div class="t-ctx"><div class="t-axis">' + (n ? meAv() : avatarFor(d)) + '</div><div class="t-body"><b class="t-name">' + esc(n ? me().name : d.author) + '</b><div class="t-text muted">' + esc(n ? U.firstSentence(n.contentMarkdown, 120) : d.title) + '</div></div></div>';
    }
    const q = dr.quote;
    const blocks = dr.blocks.map((b, i) => '<div class="t-cblock line"><div class="t-axis">' + meAv() + '</div><div class="t-body"><div class="t-head"><b class="t-name">' + esc(me().name) + '</b>' + (rt && i === 0 ? '<span class="t-meta">回覆 ' + esc(rt.noteId ? '筆記' : (A.doc(rt.docId) || {}).author || '') + '</span>' : '') + '<span class="flex1"></span>' + (i > 0 ? '<button class="t-more" data-act="t-rm-block" data-i="' + i + '" title="移除">' + ic('x', 16) + '</button>' : '') + '</div>' +
      '<textarea id="tb-' + i + '" class="t-ta" data-input="tblock" data-i="' + i + '" data-wiki rows="2" placeholder="' + (i === 0 ? (rt ? '回覆…' : '有什麼新鮮事？') : '新增更多內容…') + '">' + esc(b) + '</textarea>' +
      (i === 0 && q ? '<div class="t-cq">' + noteQuoteCard(q) + '<button class="q-x" data-act="cp-unquote" title="移除引用">' + ic('x', 14) + '</button></div>' : '') +
      (i === 0 ? '<div class="t-attach"><button class="t-ib sm" data-act="pick-file" title="拖放或匯入 .epub">' + ic('paperclip', 18) + '</button><button class="t-ib sm" data-act="pick-vault" title="匯入 Obsidian 資料夾">' + ic('layers', 18) + '</button><button class="t-ib sm" data-act="menu" data-menu="quotepick" title="引用書庫文獻">' + ic('book', 18) + '</button><button class="t-ib sm" data-act="md-wrap" data-target="tb-0" data-a="[[" data-b="]]" title="雙向連結">' + ic('link', 18) + '</button></div>' : '') +
      '</div></div>').join('');
    const can = dr.blocks.some((b) => b.trim()) || q;
    return '<div class="t-modal-back" data-act="t-modal-back"><div class="t-modal" role="dialog" aria-modal="true" aria-label="撰寫串文">' +
      '<div class="t-mh"><button class="t-cancel" data-act="t-modal-cancel">取消</button><b>' + (rt ? '回覆串文' : '新串文') + '</b><span class="t-mh-r">' + ic('more', 18) + '</span></div>' +
      '<div class="t-mb">' + ctx + blocks +
      '<button class="t-addrow" data-act="t-add-block"><div class="t-axis">' + meAv('faded') + '</div><span>新增到串文</span></button></div>' +
      '<div class="t-mf"><span class="muted">支援 Markdown 與 [[ 連結</span><button class="t-post" data-act="t-post" ' + (can ? '' : 'disabled') + '>發佈</button></div>' +
      '</div></div>';
  }
})();
