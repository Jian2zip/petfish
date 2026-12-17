/* 全域狀態（Zustand 式單一 Store）：兩個 UI 殼層共用同一份資料與草稿 */
(function () {
  const U = R.u;
  const S = (R.S = {
    docs: [], highlights: [], notes: [], tags: [], glossary: [], para: {},
    prefs: { uiMode: 'gmail', fontSizeTier: 'md', readingFont: 'song', paperSurface: 'pure-white', readingFlow: 'scrolled', sidebarCollapsed: false, profile: { name: '我', handle: 'reader', bio: '在書頁之間寫字的人。' } },
    drafts: { compose: { title: '', tagIds: [], blocks: [''], quote: null, replyTo: null, docId: null }, reply: {}, pendingQuote: {} },
    open: { docId: null, spine: 0 },
    ui: {
      g: { nav: 'inbox', tab: 'deep', tagFilter: [], search: '', filters: { format: '', len: '', status: '' }, selected: [], page: 0, view: 'list', drawer: null, compose: null, glossQ: '', menus: null },
      t: { view: 'feed', tab: 'stream', filterDoc: '', filterTag: '', expanded: [], readerOpen: false, modal: false, searchQ: '', tocOpen: false, replyOpen: null },
      search: '',
    },
    pomo: { mode: 'focus', remaining: 1500, running: false, rounds: 0 },
  });

  /* ---------- 渲染排程 ---------- */
  let queued = false;
  R.emit = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; R.app && R.app.render(); });
  };

  const A = (R.A = {});
  const save = (store, o) => R.db.put(store, o);
  const savePrefs = () => R.db.put('kv', { key: 'prefs', value: S.prefs });
  const saveDrafts = U.debounce(() => R.db.put('kv', { key: 'drafts', value: S.drafts }), 400);
  A.saveDrafts = saveDrafts;

  /* ---------- 載入與種子資料 ---------- */
  A.load = async () => {
    await R.db.open();
    const seeded = await R.db.get('kv', 'seeded');
    if (!seeded) await A.seed();
    S.docs = await R.db.all('docs');
    S.highlights = await R.db.all('highlights');
    S.notes = await R.db.all('notes');
    S.tags = await R.db.all('tags');
    S.glossary = await R.db.all('glossary');
    const p = await R.db.get('kv', 'prefs');
    if (p) Object.assign(S.prefs, p.value);
    const pr = await R.db.get('kv', 'para');
    if (pr && pr.value) S.para = pr.value;
    const d = await R.db.get('kv', 'drafts');
    if (d && d.value) Object.assign(S.drafts, d.value);
    // 附評注的範例論文（舊使用者也會補上一次）
    if (!(await R.db.get('kv', 'seed-annot'))) {
      await R.db.put('kv', { key: 'seed-annot', value: true });
      const out = await A.importFiles([new File([R.sample.annotatedMd], '演算法策展與品味的再分配.md', { type: 'text/markdown' })], { quiet: true });
      if (out[0]) { out[0].isSample = true; out[0].source = '範例文化研究期刊 · 第 12 卷'; save('docs', out[0]); }
    }
    // 參考讀物：首次啟動時從 books/ 匯入公有領域 EPUB（失敗不標記，下次啟動再試）
    if (!(await R.db.get('kv', 'seed-refbooks'))) {
      try {
        const idx = await (await fetch('books/index.json', { cache: 'no-cache' })).json();
        const tag = A.addTag(idx.tag);
        for (const b of idx.books) {
          const r = await fetch('books/' + b.file);
          if (!r.ok) throw new Error(b.file);
          const out = await A.importFiles([new File([await r.arrayBuffer()], b.file, { type: 'application/epub+zip' })], { quiet: true });
          const d = out[0];
          if (d) { d.isReference = true; d.source = b.source; d.title = b.title || d.title; d.author = b.author || d.author; d.excerptSummary = b.summary || d.excerptSummary; if (tag && !d.tagIds.includes(tag.id)) d.tagIds.push(tag.id); save('docs', d); }
        }
        await R.db.put('kv', { key: 'seed-refbooks', value: true });
      } catch (e) { console.warn('參考讀物匯入未完成', e); }
    }
    // 範例書內文更新時同步（保留進度、劃線與筆記）
    S.docs.forEach((doc) => {
      const fresh = doc.isSample && !doc.isNote && R.sample.docs.find((x) => x.id === doc.id);
      const lens = fresh && fresh.chapters.map((c) => c.html.replace(/<[^>]+>/g, '').length);
      if (fresh && (JSON.stringify(fresh.chapters) !== JSON.stringify(doc.chapters) || JSON.stringify(lens) !== JSON.stringify(doc.chapterLengths))) {
        doc.chapters = fresh.chapters; doc.chapterLengths = fresh.chapters.map((c) => c.html.replace(/<[^>]+>/g, '').length); save('docs', doc);
      }
    });
    // 間隔複習到期 → 回到待讀清單
    const now = Date.now();
    S.docs.forEach((doc) => {
      if (doc.status === 'snoozed' && doc.snoozeUntil && new Date(doc.snoozeUntil).getTime() <= now) {
        doc.status = 'inbox'; doc.isUnread = true; doc.snoozeUntil = null; save('docs', doc);
      }
    });
    A.sortDocs();
  };
  A.seed = async () => {
    const s = R.sample;
    const docs = s.docs.map((d) => {
      const text = d.chapters.map((c) => c.html.replace(/<[^>]+>/g, ' ')).join(' ');
      const c = U.countReading(text);
      return Object.assign({
        fileHash: 'sample-' + d.id, filePath: 'sample://' + d.id, coverUrl: '', snoozeUntil: null, lastCfi: '',
        excerptSummary: U.firstSentence(d.chapters[0].html.replace(/<h\d[^>]*>.*?<\/h\d>/g, '').replace(/<[^>]+>/g, ''), 90),
        estimatedMinutes: d.isNote ? Math.max(1, Math.round(c.minutes)) : Math.round(d.pageCount * 1.5),
        chapterLengths: d.chapters.map((ch) => ch.html.replace(/<[^>]+>/g, '').length), isSample: true,
      }, d);
    });
    await R.db.putMany('tags', s.tags);
    await R.db.putMany('docs', docs);
    await R.db.putMany('highlights', s.highlights);
    await R.db.putMany('notes', s.notes.map((n) => Object.assign({ wikilinks: U.wikilinks(n.contentMarkdown), updatedAt: n.createdAt }, n)));
    await R.db.putMany('glossary', s.glossary);
    await R.db.put('kv', { key: 'seeded', value: true });
  };
  A.resetAll = async () => {
    await R.db.clearAll();
    location.reload();
  };
  A.sortDocs = () => S.docs.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));

  /* ---------- 查詢 ---------- */
  A.doc = (id) => S.docs.find((d) => d.id === id);
  A.tag = (id) => S.tags.find((t) => t.id === id);
  A.hl = (id) => S.highlights.find((h) => h.id === id);
  A.note = (id) => S.notes.find((n) => n.id === id);
  A.docHls = (id) => S.highlights.filter((h) => h.bookId === id).sort((a, b) => (a.spine - b.spine) || a.createdAt.localeCompare(b.createdAt));
  A.docNotes = (id) => S.notes.filter((n) => n.bookId === id).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  A.topNotes = (id) => A.docNotes(id).filter((n) => !n.parentNoteId);
  A.children = (nid) => S.notes.filter((n) => n.parentNoteId === nid).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  /* ---------- 雙向連結索引（書名、別名、檔名 → 文獻；上千篇筆記也能即時查詢） ---------- */
  let linkVer = 0, IX = null;
  A.linksChanged = () => { linkVer++; };
  const keyOf = (s) => String(s || '').trim().toLowerCase();
  function index() {
    if (IX && IX.ver === linkVer && IX.nDocs === S.docs.length && IX.nNotes === S.notes.length) return IX;
    const titles = new Map();
    const put = (k, d) => { k = keyOf(k); if (k && !titles.has(k)) titles.set(k, d); };
    S.docs.forEach((d) => put(d.title, d));
    S.docs.forEach((d) => { (d.aliases || []).forEach((a) => put(a, d)); if (d.vaultPath) put(d.vaultPath.split('/').pop().replace(/\.md$/i, ''), d); put(d.title.split(/[：:｜|—]/)[0], d); });
    const memo = new Map();
    const find = (t) => {
      const q = keyOf(t);
      if (!q) return null;
      if (titles.has(q)) return titles.get(q);
      if (memo.has(q)) return memo.get(q);
      const r = S.docs.find((d) => d.title.toLowerCase().startsWith(q)) || S.docs.find((d) => d.title.toLowerCase().includes(q)) || null;
      memo.set(q, r);
      return r;
    };
    const out = new Map(), inn = new Map();
    const link = (from, to, entry) => {
      if (!to || to.id === from) return;
      if (!out.has(from)) out.set(from, new Map());
      out.get(from).set(to.id, to);
      if (!inn.has(to.id)) inn.set(to.id, []);
      const arr = inn.get(to.id);
      if (!arr.some((e) => e.doc.id === entry.doc.id && e.type === entry.type && (e.note || {}).id === (entry.note || {}).id)) arr.push(entry);
    };
    S.docs.forEach((d) => (d.wikiTargets || (d.noteBody ? U.wikilinks(d.noteBody) : [])).forEach((w) => link(d.id, find(w), { type: 'doc', doc: d })));
    S.notes.forEach((n) => { const d = A.doc(n.bookId); if (d) U.wikilinks(n.contentMarkdown).forEach((w) => link(d.id, find(w), { type: 'note', note: n, doc: d })); });
    IX = { ver: linkVer, nDocs: S.docs.length, nNotes: S.notes.length, find, out, inn };
    return IX;
  }
  A.findByTitle = (t) => index().find(U.wikiTarget(t) || t);
  A.outLinks = (docId) => [...((index().out.get(docId) || new Map()).values())];
  A.backLinks = (docId) => (index().inn.get(docId) || []).slice();
  const plainCache = new WeakMap();
  A.plainOf = (d) => {
    const hit = plainCache.get(d);
    if (hit && hit.ch === d.chapters) return hit.t;
    const t = (d.chapters || []).map((c) => c.html.replace(/<[^>]+>/g, ' ')).join(' ').replace(/\s+/g, ' ').toLowerCase();
    plainCache.set(d, { ch: d.chapters, t });
    return t;
  };
  A.degree = (docId) => { const ix = index(); return (ix.out.get(docId) || new Map()).size + (ix.inn.get(docId) || []).length; };
  A.counts = () => ({
    inbox: S.docs.filter((d) => d.status === 'inbox' && d.isUnread).length,
    starred: S.docs.filter((d) => d.isStarred && d.status !== 'draft').length,
    snoozed: S.docs.filter((d) => d.status === 'snoozed').length,
    archived: S.docs.filter((d) => d.status === 'archived').length,
    drafts: S.docs.filter((d) => d.status === 'draft').length,
  });

  /* ---------- 偏好 ---------- */
  A.setPref = (k, v) => {
    S.prefs[k] = v; savePrefs();
    if (k === 'fontSizeTier') R.reader.applyTier(v);
    else if (k === 'paperSurface') R.reader.applyPaper(v);
    else if (k === 'readingFont') R.reader.applyFont(v);
    else if (k === 'readingFlow') R.reader.applyFlow(v);
    R.emit();
  };
  A.setMode = (m) => {
    if (m === S.prefs.uiMode) return;
    R.reader.captureAnchor();
    S.prefs.uiMode = m; savePrefs();
    document.documentElement.setAttribute('data-ui-theme', m);
    // 開啟中的書籍在兩種殼層間保留
    if (S.open.docId) { if (m === 'threads') S.ui.t.readerOpen = true; else S.ui.g.view = 'reader'; }
    // 撰寫中的草稿也一併帶過去
    if (S.ui.g.compose && m === 'threads') { S.ui.t.modal = true; S.ui.g.compose = null; }
    else if (S.ui.t.modal && m === 'gmail') { S.ui.g.compose = { tab: 'note', min: false, max: false }; S.ui.t.modal = false; }
    R.ui && R.ui.closeMenus();
    R.emit();
    U.toast(m === 'gmail' ? '已切換至 Jmail' : '已切換至 ThreadRead');
  };

  /* ---------- 文獻狀態 ---------- */
  A.touch = (d) => { d.updatedAt = U.now(); };
  A.updateDoc = (id, patch, quiet) => {
    const d = A.doc(id); if (!d) return;
    Object.assign(d, patch);
    if (!quiet) A.touch(d);
    save('docs', d);
    R.emit();
  };
  /* ---------- 段落互動（ThreadRead 閱讀器：每段一格，可按讚／轉發／收藏） ---------- */
  A.paraKey = (bookId, spine, n) => bookId + '|' + spine + '|' + n;
  A.para = (k) => S.para[k] || {};
  A.paraToggle = (k, f, meta) => {
    const o = S.para[k] || (S.para[k] = {});
    if (o[f]) delete o[f]; else { o[f] = 1; if (meta) Object.assign(o, meta); }
    if (!o.like && !o.repost && !o.save) delete S.para[k];
    R.db.put('kv', { key: 'para', value: S.para });
    R.emit();
  };
  A.paraReplies = (k) => S.notes.filter((n) => n.paraKey === k).length;
  A.paraEntries = (f) => Object.keys(S.para).filter((k) => S.para[k][f]).map((k) => Object.assign({ key: k }, S.para[k]));
  /* 個人檔案互動統計：段落、回覆、書籍的互動一併計入 */
  A.interactionStats = () => {
    const likes = A.paraEntries('like').length + S.notes.filter((n) => n.isResonated).length + S.docs.filter((d) => d.isStarred && d.status !== 'draft').length;
    const reposts = A.paraEntries('repost').length + S.docs.filter((d) => d.isNote && d.quote && d.status !== 'draft').length;
    return { likes, reposts, saves: A.paraEntries('save').length, replies: S.notes.length };
  };
  A.toggleStar = (id) => { const d = A.doc(id); A.updateDoc(id, { isStarred: !d.isStarred }, true); };
  /* 狀態快照：封存、延後、批次動作都可「復原」 */
  const snap = (ids) => ids.map(A.doc).filter(Boolean).map((d) => ({ id: d.id, status: d.status, isUnread: d.isUnread, snoozeUntil: d.snoozeUntil }));
  const restore = (sn) => { sn.forEach((x) => { const d = A.doc(x.id); if (d) { Object.assign(d, x); save('docs', d); } }); R.emit(); U.toast('已復原'); };
  A.archive = (id) => A.archiveMany([id], A.doc(id) && A.doc(id).status === 'archived' ? 'inbox' : 'archived');
  A.archiveMany = (ids, to) => {
    ids = ids.filter((id) => A.doc(id));
    if (!ids.length) return;
    to = to || 'archived';
    const sn = snap(ids);
    ids.forEach((id) => A.updateDoc(id, { status: to, isUnread: false, snoozeUntil: null }, true));
    const n = ids.length > 1 ? ids.length + ' 封郵件' : '對話';
    U.toast(to === 'archived' ? '已封存' + n : '已將' + n + '移至收件匣', { undo: () => restore(sn) });
  };
  A.setUnread = (id, v) => A.updateDoc(id, { isUnread: v }, true);
  A.snooze = (id, iso) => A.snoozeMany([id], iso);
  A.snoozeMany = (ids, iso) => {
    const sn = snap(ids);
    ids.forEach((id) => A.updateDoc(id, { status: 'snoozed', snoozeUntil: iso }, true));
    U.toast('已延後至 ' + U.fmtDate(iso) + ' 08:00', { undo: () => restore(sn) });
  };
  /* 刪除可復原：先保留書籍、劃線、筆記與原檔的副本，6 秒內按「復原」即可寫回 */
  A.deleteDocs = async (ids) => {
    const docs = ids.map(A.doc).filter(Boolean);
    if (!docs.length) return;
    const keep = { docs: docs.slice(), hls: S.highlights.filter((h) => ids.includes(h.bookId)), notes: S.notes.filter((n) => ids.includes(n.bookId)), files: [] };
    for (const d of docs) { try { const f = await R.db.get('files', d.id); if (f) keep.files.push(f); } catch (e) {} }
    for (const d of docs) await A.deleteDoc(d.id);
    U.toast(docs.length > 1 ? '已將 ' + docs.length + ' 封郵件移至垃圾桶' : '已將對話移至垃圾桶', { undo: async () => {
      keep.docs.forEach((d) => { if (!A.doc(d.id)) { S.docs.push(d); save('docs', d); } });
      keep.hls.forEach((h) => { S.highlights.push(h); save('highlights', h); });
      keep.notes.forEach((n) => { S.notes.push(n); save('notes', n); });
      keep.files.forEach((f) => R.db.put('files', f));
      A.linksChanged(); A.sortDocs(); R.emit(); U.toast('已復原');
    } });
  };
  /* 轉發數：引用某本書、某則筆記或某段劃線的串文數 */
  A.reposts = (kind, id) => S.docs.filter((d) => d.isNote && d.quote && d.status !== 'draft' && (kind === 'root' ? d.quote.docId === id && d.id !== id : d.quote.noteId === id || (A.note(id) && A.note(id).highlightId && d.quote.hlId === A.note(id).highlightId))).length;
  A.profile = () => Object.assign({ name: '我', handle: 'reader', bio: '' }, S.prefs.profile || {});
  A.deleteDoc = async (id) => {
    const d = A.doc(id); if (!d) return;
    S.docs = S.docs.filter((x) => x.id !== id);
    if (Object.keys(S.para).some((k) => k.startsWith(id + '|'))) { Object.keys(S.para).forEach((k) => { if (k.startsWith(id + '|')) delete S.para[k]; }); R.db.put('kv', { key: 'para', value: S.para }); }
    S.highlights.filter((h) => h.bookId === id).forEach((h) => R.db.del('highlights', h.id));
    S.notes.filter((n) => n.bookId === id).forEach((n) => R.db.del('notes', n.id));
    S.highlights = S.highlights.filter((h) => h.bookId !== id);
    S.notes = S.notes.filter((n) => n.bookId !== id);
    R.db.del('docs', id); R.db.del('files', id);
    if (S.open.docId === id) A.closeDoc();
    S.ui.g.selected = S.ui.g.selected.filter((x) => x !== id);
    R.emit();
  };
  A.toggleDocTag = (docId, tagId) => {
    const d = A.doc(docId);
    const has = d.tagIds.includes(tagId);
    A.updateDoc(docId, { tagIds: has ? d.tagIds.filter((t) => t !== tagId) : d.tagIds.concat(tagId) }, true);
  };
  const COLORS = ['blue', 'green', 'purple', 'orange', 'red', 'teal'];
  A.addTag = (name) => {
    name = String(name || '').trim();
    if (!name) return null;
    const ex = S.tags.find((t) => t.name === name);
    if (ex) return ex;
    const t = { id: U.uid('t'), name, color: COLORS[S.tags.length % COLORS.length] };
    S.tags.push(t); save('tags', t); R.emit();
    return t;
  };
  A.deleteTag = (id) => {
    S.tags = S.tags.filter((t) => t.id !== id); R.db.del('tags', id);
    S.docs.forEach((d) => { if (d.tagIds.includes(id)) { d.tagIds = d.tagIds.filter((x) => x !== id); save('docs', d); } });
    S.ui.g.tagFilter = S.ui.g.tagFilter.filter((x) => x !== id);
    R.emit();
  };

  /* ---------- 劃線與筆記 ---------- */
  A.addHighlight = (h) => {
    const o = Object.assign({ id: U.uid('h'), color: 'yellow', createdAt: U.now() }, h);
    S.highlights.push(o); save('highlights', o);
    const d = A.doc(o.bookId); if (d) { A.touch(d); save('docs', d); }
    R.emit();
    return o;
  };
  A.updateHighlight = (id, patch) => { const h = A.hl(id); if (!h) return; Object.assign(h, patch); save('highlights', h); R.emit(); };
  A.deleteHighlight = (id) => {
    S.highlights = S.highlights.filter((h) => h.id !== id); R.db.del('highlights', id);
    S.notes.forEach((n) => { if (n.highlightId === id) { n.highlightId = null; save('notes', n); } });
    R.reader.removeHighlight(id);
    R.emit();
  };
  A.addNote = (n) => {
    const o = Object.assign({ id: U.uid('nt'), parentNoteId: null, isResonated: false, createdAt: U.now() }, n);
    o.updatedAt = o.createdAt;
    o.wikilinks = U.wikilinks(o.contentMarkdown).map((w) => (A.findByTitle(w) || {}).id).filter(Boolean);
    S.notes.push(o); save('notes', o);
    const d = A.doc(o.bookId); if (d) { A.touch(d); save('docs', d); A.sortDocs(); }
    R.emit();
    return o;
  };
  A.toggleResonate = (id) => { const n = A.note(id); n.isResonated = !n.isResonated; save('notes', n); R.emit(); };
  A.deleteNote = (id) => {
    const ids = new Set([id]);
    let grew = true;
    while (grew) { grew = false; S.notes.forEach((n) => { if (n.parentNoteId && ids.has(n.parentNoteId) && !ids.has(n.id)) { ids.add(n.id); grew = true; } }); }
    S.notes = S.notes.filter((n) => !ids.has(n.id));
    ids.forEach((x) => R.db.del('notes', x));
    R.emit();
  };

  /* ---------- 綜合筆記（以 md 文獻表示） ---------- */
  A.saveNoteDoc = ({ id, title, body, tagIds, status, quote }) => {
    const fm = U.parseFrontmatter(body);
    title = (title || fm.title || U.firstSentence(body, 30) || '未命名筆記').trim();
    if (Array.isArray(fm.tags)) fm.tags.forEach((n) => { const t = A.addTag(n); if (t && !tagIds.includes(t.id)) tagIds = tagIds.concat(t.id); });
    let d = id && A.doc(id);
    const base = {
      format: 'md', isNote: true, title, author: '我', source: '個人筆記', noteBody: body,
      chapters: R.epub.chaptersFromMarkdown(body, title), tagIds: tagIds || [], status: status || 'inbox',
      excerptSummary: U.firstSentence(body, 90), quote: quote || null, updatedAt: U.now(),
    };
    base.estimatedMinutes = Math.max(1, Math.round(U.countReading(body).minutes));
    if (d) Object.assign(d, base);
    else {
      d = Object.assign({
        id: U.uid('n'), fileHash: '', filePath: '', depthCategory: 'short', isUnread: false, isStarred: false,
        progressPercent: 0, pageCount: 1, coverUrl: '', snoozeUntil: null, lastCfi: '', createdAt: U.now(), chapterLengths: [1],
      }, base);
      S.docs.unshift(d);
    }
    save('docs', d);
    R.store.dropSource(d.id);
    A.linksChanged();
    A.sortDocs();
    R.emit();
    return d;
  };

  /* ---------- 匯入 ---------- */
  A.importFiles = async (files, opts) => {
    const quiet = opts && opts.quiet;
    const out = [];
    for (const f of files) {
      const name = f.name || 'file';
      const ext = name.split('.').pop().toLowerCase();
      try {
        const buf = await f.arrayBuffer();
        const hash = await U.hashHex(buf);
        const dup = S.docs.find((d) => d.fileHash === hash);
        if (dup) { U.toast('已在書庫中：' + dup.title); out.push(dup); continue; }
        const base = {
          id: U.uid('b'), fileHash: hash, filePath: 'library/' + name, status: 'inbox', isUnread: true, isStarred: false,
          progressPercent: 0, tagIds: [], createdAt: U.now(), updatedAt: U.now(), snoozeUntil: null, lastCfi: '', coverUrl: '',
        };
        let d;
        if (ext === 'epub') {
          const info = await R.epub.importEpub(buf);
          d = Object.assign(base, {
            format: 'epub', title: info.meta.title, author: info.meta.author, source: info.meta.publisher || '', lang: info.meta.language,
            excerptSummary: info.excerpt, coverUrl: info.coverUrl, pageCount: info.pageCount, estimatedMinutes: info.estimatedMinutes,
            depthCategory: info.estimatedMinutes > 45 ? 'deep' : 'short', toc: info.toc, spineTitles: info.spineTitles, chapterLengths: info.chapterLengths,
          });
          await R.db.put('files', { id: d.id, name, data: buf });
        } else if (ext === 'md' || ext === 'markdown' || ext === 'txt') {
          const text = new TextDecoder().decode(buf);
          const fm = U.parseFrontmatter(text);
          const title = fm.title || name.replace(/\.[^.]+$/, '');
          const annotated = ext !== 'txt' && R.annot.detect(text);
          const parsed = annotated ? R.annot.parse(text, title) : null;
          const chapters = parsed ? parsed.chapters : ext === 'txt' ? [{ title, html: text.split(/\n{2,}/).map((p) => '<p>' + U.esc(p) + '</p>').join('') }] : R.epub.chaptersFromMarkdown(text, title);
          const plain = chapters.map((x) => x.html.replace(/<h\d[^>]*>.*?<\/h\d>/g, ' ').replace(/<aside[\s\S]*?<\/aside>/g, ' ').replace(/<[^>]+>/g, ' ')).join(' ');
          const c = U.countReading(plain);
          const tagIds = (Array.isArray(fm.tags) ? fm.tags : fm.tags ? [fm.tags] : []).map((n) => (A.addTag(n) || {}).id).filter(Boolean);
          d = Object.assign(base, {
            format: 'md', title, author: fm.author || '未知作者', source: fm.source || name, chapters, chapterLengths: chapters.map((x) => x.html.replace(/<[^>]+>/g, '').length),
            excerptSummary: U.firstSentence(fm.summary || plain, 90), pageCount: +fm.pages || Math.max(1, Math.round(plain.length / 1800)), estimatedMinutes: Math.max(1, Math.round(c.minutes)),
            depthCategory: fm.depth === 'short' || fm.depth === 'deep' ? fm.depth : c.minutes > 45 ? 'deep' : 'short', tagIds,
            annotations: parsed ? parsed.stats : null, originalFormat: fm.original_format || '',
          });
          if (parsed) d._replies = parsed.replies;
        } else if (ext === 'pdf') {
          d = Object.assign(base, {
            format: 'pdf', title: name.replace(/\.pdf$/i, ''), author: '未知作者', source: name, excerptSummary: 'PDF 文件（以瀏覽器內建檢視器開啟）',
            pageCount: Math.max(1, Math.round(buf.byteLength / 60000)), estimatedMinutes: Math.max(5, Math.round(buf.byteLength / 60000) * 3), depthCategory: 'deep', chapterLengths: [1],
          });
          await R.db.put('files', { id: d.id, name, data: buf });
        } else { U.toast('不支援的格式：.' + ext); continue; }
        const replies = d._replies; delete d._replies;
        S.docs.unshift(d); await R.db.put('docs', d);
        if (replies && replies.length) R.annot.importReplies(d, replies, d.chapters);
        out.push(d);
        if (!quiet) U.toast('已匯入：' + d.title + (d.annotations ? '（' + d.annotations.floats + ' 則懸浮評注、' + d.annotations.comments + ' 則評論、' + d.annotations.replies + ' 則回覆）' : ''));
      } catch (e) {
        console.error(e);
        U.toast('匯入失敗：' + (e.message || e));
      }
    }
    R.emit();
    return out;
  };

  /* ---------- 詞典 ---------- */
  A.addGloss = (term, definition, bookId) => {
    const g = { id: U.uid('g'), term: term.trim(), definition: definition.trim(), bookId: bookId || '', createdAt: U.now() };
    S.glossary.unshift(g); save('glossary', g); R.emit();
  };
  A.delGloss = (id) => { S.glossary = S.glossary.filter((g) => g.id !== id); R.db.del('glossary', id); R.emit(); };

  /* ---------- 開啟 / 關閉書籍 ---------- */
  A.openDoc = async (id, opts) => {
    const d = A.doc(id); if (!d) return;
    if (d.status === 'draft' && d.isNote) { R.ui.openComposeFor(d); return; }
    S.open.docId = id;
    S.ui.g.showOlder = false; S.ui.g.showLater = false;
    if (d.isUnread) { d.isUnread = false; save('docs', d); }
    if (S.prefs.uiMode === 'gmail') S.ui.g.view = 'reader'; else S.ui.t.readerOpen = true;
    R.emit();
    await R.reader.open(d, opts || {});
  };
  A.closeDoc = () => {
    R.reader.flushProgress();
    S.open.docId = null;
    S.ui.g.view = 'list';
    S.ui.t.readerOpen = false;
    S.ui.t.tocOpen = false;
    R.reader.close();
    R.emit();
  };

  /* ---------- 書籍來源快取 ---------- */
  const sources = new Map();
  R.store = {
    source: async (d) => {
      if (sources.has(d.id)) return sources.get(d.id);
      let src;
      if (d.chapters) src = R.epub.sourceFromChapters(d.chapters);
      else if (d.format === 'epub') {
        const f = await R.db.get('files', d.id);
        if (!f) throw new Error('找不到書籍原檔（可能已被瀏覽器清除），請重新匯入');
        src = await R.epub.sourceFromEpub(f.data, d);
      } else if (d.format === 'pdf') {
        const f = await R.db.get('files', d.id);
        const url = f ? URL.createObjectURL(new Blob([f.data], { type: 'application/pdf' })) : '';
        src = {
          kind: 'pdf', spineCount: 1, toc: [{ label: d.title, spine: 0, frag: '', depth: 0 }], titleOf: () => d.title, resolveHref: () => ({ spine: -1 }),
          load: async () => { const w = document.createElement('div'); w.className = 'pdf-wrap'; w.innerHTML = url ? '<iframe class="pdf-frame" title="PDF"></iframe><p class="pdf-note">PDF 以瀏覽器內建檢視器顯示；劃線與 CFI 定位僅支援 EPUB 與 Markdown。</p>' : '<p>找不到 PDF 原檔。</p>'; if (url) w.querySelector('iframe').src = url; return w; },
          dispose: () => url && URL.revokeObjectURL(url),
        };
      } else src = R.epub.sourceFromChapters([{ title: d.title, html: '<p>' + U.esc(d.excerptSummary) + '</p>' }]);
      sources.set(d.id, src);
      return src;
    },
    dropSource: (id) => { const s = sources.get(id); if (s) { s.dispose && s.dispose(); sources.delete(id); } },
  };

  /* ---------- Markdown 匯出（YAML frontmatter + 劃線 + 筆記串） ---------- */
  A.exportDocMd = (id) => {
    const d = A.doc(id);
    const tagNames = d.tagIds.map((t) => (A.tag(t) || {}).name).filter(Boolean);
    const lines = ['---', 'title: "' + d.title.replace(/"/g, '\\"') + '"', 'author: "' + d.author + '"', 'source: "' + (d.source || '') + '"', 'format: ' + d.format,
      'tags: [' + tagNames.join(', ') + ']', 'status: ' + d.status, 'progress: ' + Math.round(d.progressPercent || 0) + '%', 'exported: ' + U.localDate(), '---', '', '# ' + d.title, ''];
    if (d.noteBody) lines.push(d.noteBody.replace(/^---[\s\S]*?---\s*/, ''), '');
    const hls = A.docHls(id);
    if (hls.length) {
      lines.push('## 劃線摘錄', '');
      hls.forEach((h) => lines.push('> ' + h.quotedText, '> — ' + (h.chapterTitle || '') + (h.pageLabel ? '，' + h.pageLabel : ''), ''));
    }
    const top = A.topNotes(id);
    if (top.length) {
      lines.push('## 讀書筆記串', '');
      const walk = (n, depth) => {
        const pad = '  '.repeat(depth);
        lines.push(pad + '- **' + U.localDate(n.createdAt) + '**' + (n.isResonated ? ' ♥' : '') + '：' + n.contentMarkdown.replace(/\n/g, '\n' + pad + '  '));
        A.children(n.id).forEach((c) => walk(c, depth + 1));
      };
      top.forEach((n) => walk(n, 0));
    }
    return lines.join('\n');
  };
  A.exportThreadMd = (noteId, docId) => {
    const d = A.doc(docId);
    const lines = ['---', 'title: "' + d.title.replace(/"/g, '\\"') + '"', 'author: "' + d.author + '"', 'source: "' + (d.source || '') + '"', 'exported: ' + U.localDate(), '---', ''];
    const n = noteId ? A.note(noteId) : null;
    const h = n && n.highlightId ? A.hl(n.highlightId) : null;
    if (h) lines.push('> ' + h.quotedText, '> — 《' + d.title + '》' + (h.chapterTitle ? '，' + h.chapterTitle : '') + (h.pageLabel ? '，' + h.pageLabel : ''), '');
    const walk = (x, depth) => { lines.push('  '.repeat(depth) + '- ' + x.contentMarkdown.replace(/\n/g, ' ')); A.children(x.id).forEach((c) => walk(c, depth + 1)); };
    if (n) walk(n, 0);
    else { if (d.noteBody) lines.push(d.noteBody.replace(/^---[\s\S]*?---\s*/, ''), ''); A.topNotes(docId).forEach((x) => walk(x, 0)); }
    return lines.join('\n');
  };
})();
