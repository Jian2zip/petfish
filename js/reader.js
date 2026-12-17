/* 共用 EPUB 沉浸閱讀引擎：章節懶加載、三段字級、CFI 定位、劃線、選取工具列、書內搜尋 */
(function () {
  const U = R.u, S = R.S, A = R.A;
  const RD = (R.reader = { doc: null, src: null, spine: 0 });
  let token = 0, pendingAnchor = null, savedTop = 0;

  /* ---------- 持久 DOM ---------- */
  const el = document.createElement('div');
  el.className = 'rd-scroll';
  el.innerHTML = '<div class="rd-page"><div class="rd-before"></div><article class="rd-content"></article><div class="rd-chapnav"></div><div class="rd-after"></div></div>';
  const content = el.querySelector('.rd-content');
  const before = el.querySelector('.rd-before');
  let lastBefore = null;
  RD.setBefore = (html) => { if (html !== lastBefore) { lastBefore = html; before.innerHTML = html; } };
  const chapnav = el.querySelector('.rd-chapnav');
  const after = el.querySelector('.rd-after');
  RD.el = el;

  RD.applyTier = (t) => {
    RD.captureAnchor();
    document.documentElement.setAttribute('data-font-tier', t);
    RD.restoreAnchor();
  };
  RD.applyPaper = (p) => { el.setAttribute('data-paper', p); };
  RD.applyFont = (f) => { document.documentElement.setAttribute('data-reading-font', f || 'song'); };
  RD.applyFlow = (f) => { el.classList.toggle('paginated', f === 'paginated'); };

  /* ---------- 掛載（殼層每次重繪後呼叫） ---------- */
  RD.beforeRender = () => { if (el.isConnected) savedTop = el.scrollTop; };
  RD.mount = (host) => {
    if (!host) return;
    if (el.parentNode !== host) host.appendChild(el);
    RD.decorate();
    if (pendingAnchor) RD.restoreAnchor();
    else el.scrollTop = savedTop;
  };
  let lastAfter = null;
  RD.setAfter = (html) => { if (html !== lastAfter) { lastAfter = html; after.innerHTML = html; } };

  /* ---------- 開啟 / 章節 ---------- */
  RD.open = async (doc, opts) => {
    const my = ++token;
    if (RD.doc && RD.doc.id !== doc.id) RD.flushProgress();
    RD.doc = doc;
    content.innerHTML = '<p class="rd-loading">正在載入章節…</p>';
    lastAfter = null;
    try { RD.src = await R.store.source(doc); }
    catch (e) { content.innerHTML = '<p class="rd-error">' + U.esc(e.message) + '</p>'; return; }
    if (my !== token) return;
    let spine = opts.spine;
    const cfi = opts.cfi || (opts.spine == null && !opts.hlId ? doc.lastCfi : '');
    const pc = cfi ? parseCfi(cfi) : null;
    if (opts.hlId) { const h = A.hl(opts.hlId); if (h) spine = h.spine; }
    if (spine == null) spine = pc ? pc.spine : doc.lastSpine || 0;
    await RD.renderSpine(U.clamp(spine, 0, RD.src.spineCount - 1), { frag: opts.frag });
    if (my !== token) return;
    requestAnimationFrame(() => {
      if (opts.hlId) RD.scrollToHighlight(opts.hlId);
      else if (pc && pc.spine === RD.spine) restoreCfi(cfi);
    });
  };
  RD.close = () => { token++; RD.doc = null; content.innerHTML = ''; lastAfter = null; after.innerHTML = ''; hidePop(); };

  RD.renderSpine = async (i, opts) => {
    opts = opts || {};
    const my = token;
    const src = RD.src;
    let node;
    try { node = await src.load(i); }
    catch (e) { content.innerHTML = '<p class="rd-error">章節載入失敗：' + U.esc(e.message) + '</p>'; return; }
    if (my !== token) return;
    content.innerHTML = '';
    while (node.firstChild) content.appendChild(node.firstChild);
    content.setAttribute('lang', (RD.doc.lang || '').startsWith('en') || /^[\x00-\x7F]+$/.test(RD.doc.title) ? 'en' : 'zh-Hant');
    RD.spine = i;
    S.open.spine = i;
    wrapAttachments(i);
    applyHighlights();
    RD.decorate();
    renderMermaid();
    const imgs = [...content.querySelectorAll('img')];
    if (imgs.length) await Promise.race([Promise.all(imgs.map((im) => (im.decode ? im.decode().catch(() => {}) : null))), new Promise((r) => setTimeout(r, 600))]);
    if (my !== token) return;
    chapnav.innerHTML =
      (i > 0 ? '<button class="rd-navbtn" data-act="rd-prev">' + R.ic('left', 18) + '<span>上一章<small>' + U.esc(src.titleOf(i - 1)) + '</small></span></button>' : '<span></span>') +
      (i < src.spineCount - 1 ? '<button class="rd-navbtn next" data-act="rd-next"><span>下一章<small>' + U.esc(src.titleOf(i + 1)) + '</small></span>' + R.ic('right', 18) + '</button>' : '<span class="rd-end">全書完</span>');
    const alignMail = opts.align && S.prefs.uiMode === 'gmail';
    if (!alignMail) el.scrollTop = 0;
    if (opts.toEnd) el.scrollTop = el.scrollHeight;
    if (opts.frag) {
      let t = null;
      try { t = content.querySelector('#' + CSS.escape(opts.frag)); } catch (e) {}
      if (t) el.scrollTop += t.getBoundingClientRect().top - el.getBoundingClientRect().top - 12;
    }
    onScroll();
    R.emit();
    if (alignMail) requestAnimationFrame(() => requestAnimationFrame(() => RD.alignMail(true)));
  };
  /* Jmail：切換到下一封時，讓新展開的郵件標題對齊畫面頂端（頁面往上捲動），不停在舊位置或回到串頭 */
  RD.alignMail = (smooth) => {
    const m = before.querySelector('.em-msg.em-open');
    if (!m || !el.isConnected) return;
    const top = Math.max(0, el.scrollTop + m.getBoundingClientRect().top - el.getBoundingClientRect().top - 8);
    const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ top, behavior: smooth && !calm ? 'smooth' : 'auto' });
  };
  RD.go = (i, frag) => { if (!RD.src) return; RD.renderSpine(U.clamp(i, 0, RD.src.spineCount - 1), { frag, align: !frag }); };
  RD.next = () => { if (RD.src && RD.spine < RD.src.spineCount - 1) RD.renderSpine(RD.spine + 1, { align: true }); };
  RD.prev = (toEnd) => { if (RD.spine > 0) RD.renderSpine(RD.spine - 1, { toEnd }); };
  RD.page = (dir) => {
    const max = el.scrollHeight - el.clientHeight;
    if (dir > 0 && el.scrollTop >= max - 4) return RD.next();
    if (dir < 0 && el.scrollTop <= 4) return RD.prev(true);
    el.scrollBy({ top: dir * el.clientHeight * 0.92, behavior: S.prefs.readingFlow === 'paginated' ? 'auto' : 'smooth' });
  };
  RD.chapterTitle = () => (RD.src ? RD.src.titleOf(RD.spine) : '');

  /* ---------- ThreadRead：每段落獨立成格（貼文／回文），格下附互動列
     標頭與互動列皆為 .tp-x 同層元素，不含文字節點（文字用 CSS attr()），CFI 與劃線忽略它們 ---------- */
  const TP_SKIP = /^(H[1-6]|HR|TABLE|PRE|FIGURE|UL|OL)$/;
  RD.decorate = () => {
    if (!RD.doc) return;
    const on = S.prefs.uiMode === 'threads' && !RD.doc.isNote;
    if (!on) {
      if (content.querySelector('.tp-x')) { content.querySelectorAll('.tp-x').forEach((x) => x.remove()); content.querySelectorAll('.tp-cell').forEach((c) => { c.classList.remove('tp-cell', 'tp-post', 'tp-reply'); c.removeAttribute('data-pk'); }); }
      return;
    }
    const author = RD.doc.author || '', mono = U.initials(author), avc = U.avatarColor(author), cover = RD.doc.coverUrl || '';
    const blocks = [...content.children].filter((c) => !c.classList.contains('tp-x') && !TP_SKIP.test(c.tagName) && c.textContent.trim());
    const total = blocks.length;
    const ic = (n) => R.ic(n, 18);
    blocks.forEach((b, i) => {
      const key = A.paraKey(RD.doc.id, RD.spine, i), st = A.para(key), reply = i % 2 === 1;
      b.classList.add('tp-cell'); b.classList.toggle('tp-post', !reply); b.classList.toggle('tp-reply', reply);
      b.dataset.pk = key;
      let head = b.previousElementSibling; if (!head || !head.classList.contains('tp-head')) { head = document.createElement('div'); head.className = 'tp-x tp-head'; b.before(head); }
      const hh = '<i class="tp-av' + (cover ? ' img' : '') + '" data-m="' + U.esc(mono) + '"></i>';
      if (head.dataset.k !== key + reply) { head.dataset.k = key + reply; head.style.setProperty('--av', avc); if (cover) head.style.setProperty('--cv', 'url("' + cover + '")'); else head.style.removeProperty('--cv'); head.className = 'tp-x tp-head' + (reply ? ' reply' : ''); head.setAttribute('data-name', author); head.setAttribute('data-meta', (reply ? '回覆 · ' : '') + (i + 1) + ' / ' + total); head.innerHTML = hh; }
      let bar = b.nextElementSibling; if (!bar || !bar.classList.contains('tp-acts')) { bar = document.createElement('div'); bar.className = 'tp-x tp-acts'; b.after(bar); }
      const nrep = A.paraReplies(key);
      const btn = (act, icon, on, n, title) => '<button class="t-act' + (on ? ' on' : '') + '" data-act="' + act + '" data-pk="' + key + '" title="' + title + '" aria-label="' + title + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + ic(icon) + (n ? '<em data-n="' + n + '"></em>' : '') + '</button>';
      const html = btn('para-like', 'heart', st.like, st.like ? 1 : 0, st.like ? '收回讚' : '讚') + btn('para-reply', 'reply', false, nrep, '回覆') + btn('para-repost', 'repost', st.repost, st.repost ? 1 : 0, st.repost ? '取消轉發' : '轉發') + btn('para-share', 'share', false, 0, '分享（複製引文）') + '<span class="flex1"></span>' + btn('para-save', 'bookmark', st.save, 0, st.save ? '取消收藏' : '收藏');
      if (bar.dataset.h !== html) { bar.dataset.h = html; bar.innerHTML = html; }
    });
  };
  RD.paraText = (key) => { const b = content.querySelector('[data-pk="' + CSS.escape(key) + '"]'); return b ? b.textContent.replace(/\s+/g, ' ').trim() : ''; };
  /* ---------- 圖片 → 郵件附件（以 span 包覆，不新增文字節點，CFI 文字偏移不變） ---------- */
  RD.attachments = [];
  function wrapAttachments(spine) {
    RD.attachments = [];
    content.querySelectorAll('img').forEach((img, n) => {
      const raw = img.getAttribute('alt') || '';
      const file = decodeURIComponent((img.getAttribute('data-name') || '').split('/').pop());
      const name = raw && raw.length < 40 ? raw : file || '圖 ' + (n + 1);
      const w = document.createElement('span');
      w.className = 'att';
      w.setAttribute('data-att', n);
      w.setAttribute('data-label', '附件 ' + (n + 1) + '：' + name);
      img.replaceWith(w);
      w.appendChild(img);
      RD.attachments.push({ src: img.src, name, n });
    });
    infoCache.set(RD.doc.id + ':' + spine, { text: snippetOf(content), imgs: RD.attachments.length, min: U.countReading(content.textContent).minutes });
  }
  RD.lightbox = (src) => lightbox(src);

  /* Mermaid 圖表：章節中有 ```mermaid 時才從 CDN 載入；離線或載入失敗時保留原始碼 */
  let mermaidP = null;
  function loadMermaid() {
    if (window.mermaid) return Promise.resolve(window.mermaid);
    if (!mermaidP) mermaidP = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/mermaid@11.4.1/dist/mermaid.min.js';
      s.onload = () => { try { window.mermaid.initialize({ startOnLoad: false, theme: 'neutral', securityLevel: 'strict', fontFamily: 'inherit' }); res(window.mermaid); } catch (e) { rej(e); } };
      s.onerror = () => { mermaidP = null; rej(new Error('mermaid 載入失敗')); };
      document.head.appendChild(s);
    });
    return mermaidP;
  }
  function renderMermaid() {
    const nodes = [...content.querySelectorAll('pre.mermaid:not([data-processed])')];
    if (!nodes.length) return;
    const my = token;
    loadMermaid().then((m) => { if (my === token) return m.run({ nodes, suppressErrors: true }); }).catch(() => nodes.forEach((n) => n.classList.add('mermaid-off')));
  }

  /* 章節摘要快取（郵件串收合列用），背景載入 */
  const infoCache = new Map(), infoPending = new Set();
  const snippetOf = (node) => {
    const c = node.cloneNode(true);
    c.querySelectorAll('h1,h2,h3,h4,h5,h6,script,style,aside,sup').forEach((h) => h.remove());
    return c.textContent.replace(/\s+/g, ' ').trim().slice(0, 140);
  };
  RD.info = (i) => {
    if (!RD.doc || !RD.src) return null;
    const key = RD.doc.id + ':' + i;
    if (infoCache.has(key)) return infoCache.get(key);
    if (!infoPending.has(key)) {
      infoPending.add(key);
      const src = RD.src;
      src.load(i).then((n) => {
        infoCache.set(key, { text: snippetOf(n), imgs: n.querySelectorAll('img').length, min: U.countReading(n.textContent).minutes });
        infoPending.delete(key);
        R.emit();
      }).catch(() => infoPending.delete(key));
    }
    return null;
  };

  /* ---------- 進度 ---------- */
  RD.progress = () => {
    const d = RD.doc; if (!d || !RD.src) return 0;
    const lens = d.chapterLengths && d.chapterLengths.length === RD.src.spineCount ? d.chapterLengths : Array(RD.src.spineCount).fill(1);
    const total = lens.reduce((a, b) => a + b, 0);
    const before = lens.slice(0, RD.spine).reduce((a, b) => a + b, 0);
    const max = el.scrollHeight - el.clientHeight;
    const frac = max > 0 ? el.scrollTop / max : 1;
    return U.clamp(((before + frac * lens[RD.spine]) / total) * 100, 0, 100);
  };
  RD.pageInfo = () => {
    const pages = Math.max(1, Math.ceil(el.scrollHeight / Math.max(1, el.clientHeight * 0.92)));
    const cur = Math.min(pages, Math.floor(el.scrollTop / Math.max(1, el.clientHeight * 0.92)) + 1);
    return cur + ' / ' + pages;
  };
  const persist = U.debounce(() => RD.flushProgress(), 600);
  RD.flushProgress = () => {
    const d = RD.doc; if (!d || !RD.src || !el.isConnected) return;
    const p = Math.round(RD.progress());
    const cfi = currentCfi();
    d.progressPercent = Math.max(d.status === 'archived' ? 100 : 0, p);
    d.lastSpine = RD.spine;
    if (cfi) d.lastCfi = cfi;
    R.db.put('docs', d);
  };
  let ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      if (!RD.doc) return;
      const p = RD.progress();
      document.querySelectorAll('[data-rd-progress]').forEach((n) => (n.textContent = Math.round(p) + '%'));
      document.querySelectorAll('[data-rd-bar]').forEach((n) => (n.style.width = p + '%'));
      document.querySelectorAll('[data-rd-page]').forEach((n) => (n.textContent = RD.pageInfo()));
      persist();
    });
    hidePop();
  }
  el.addEventListener('scroll', onScroll, { passive: true });
  let wheelLock = 0;
  el.addEventListener('wheel', (e) => {
    if (S.prefs.readingFlow !== 'paginated') return;
    e.preventDefault();
    if (Date.now() - wheelLock < 450 || Math.abs(e.deltaY) < 8) return;
    wheelLock = Date.now();
    RD.page(e.deltaY > 0 ? 1 : -1);
  }, { passive: false });

  /* ---------- CFI ---------- */
  const isHl = (n) => n && n.nodeType === 1 && n.tagName === 'MARK' && n.hasAttribute('data-hl');
  const isTp = (n) => n && n.nodeType === 1 && n.classList.contains('tp-x');
  const kids = (p) => [...p.children].filter((c) => !isHl(c) && !isTp(c));
  function pathOf(node) {
    const steps = [];
    while (node && node !== content) {
      const p = node.parentElement; if (!p) return [];
      steps.unshift((kids(p).indexOf(node) + 1) * 2);
      node = p;
    }
    return steps;
  }
  function elAt(steps) {
    let n = content;
    for (const s of steps) { const k = kids(n)[s / 2 - 1]; if (!k) return null; n = k; }
    return n;
  }
  function anchorOf(node) {
    let n = node.nodeType === 3 ? node.parentElement : node;
    while (n && isHl(n)) n = n.parentElement;
    const tp = n && n.closest && n.closest('.tp-x');
    if (tp) n = tp.classList.contains('tp-head') ? tp.nextElementSibling : tp.previousElementSibling;
    return n && content.contains(n) ? n : content;
  }
  function lenTo(a, node, off) { const r = document.createRange(); r.setStart(a, 0); r.setEnd(node, off); return r.toString().length; }
  function textPos(root, off, isStart) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let total = 0, t, last = null;
    while ((t = w.nextNode())) {
      last = t;
      if (isStart ? off < total + t.length : off <= total + t.length) return [t, off - total];
      total += t.length;
    }
    return last ? [last, last.length] : [root, 0];
  }
  const part = (node, off) => { const a = anchorOf(node); return '/4' + pathOf(a).map((s) => '/' + s).join('') + ':' + lenTo(a, node, off); };
  const spineStep = (i) => '/6/' + (i + 1) * 2 + '!';
  function rangeCfi(range) { return 'epubcfi(' + spineStep(RD.spine) + part(range.startContainer, range.startOffset) + ',' + part(range.endContainer, range.endOffset) + ')'; }
  function parseCfi(cfi) {
    const m = String(cfi || '').match(/^epubcfi\(\/6\/(\d+)!(.*)\)$/);
    if (!m) return null;
    const parts = m[2].split(',').map((p) => {
      const x = p.match(/^\/4((?:\/\d+)*):(\d+)$/);
      return x ? { steps: x[1] ? x[1].split('/').filter(Boolean).map(Number) : [], off: +x[2] } : null;
    });
    if (parts.some((p) => !p)) return null;
    return { spine: +m[1] / 2 - 1, parts };
  }
  function pointOf(p, isStart) { const a = elAt(p.steps) || content; return textPos(a, p.off, isStart); }
  function rangeFromCfi(cfi) {
    const pc = parseCfi(cfi);
    if (!pc || pc.parts.length < 2 || pc.spine !== RD.spine) return null;
    const [sn, so] = pointOf(pc.parts[0], true), [en, eo] = pointOf(pc.parts[1], false);
    const r = document.createRange();
    try { r.setStart(sn, so); r.setEnd(en, eo); } catch (e) { return null; }
    return r.collapsed ? null : r;
  }
  RD.parseCfi = parseCfi;

  function caretAt(x, y) {
    if (document.caretRangeFromPoint) { const r = document.caretRangeFromPoint(x, y); return r ? [r.startContainer, r.startOffset] : null; }
    if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(x, y); return p ? [p.offsetNode, p.offset] : null; }
    return null;
  }
  function currentCfi() {
    if (!el.isConnected || !content.firstChild) return '';
    const er = el.getBoundingClientRect(), cr = content.getBoundingClientRect();
    if (!er.height) return '';
    for (let dy = 12; dy < 200; dy += 24) {
      const c = caretAt(cr.left + 24, er.top + dy);
      if (c && content.contains(c[0])) return 'epubcfi(' + spineStep(RD.spine) + part(c[0], c[1]) + ')';
    }
    const blocks = content.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li,blockquote,pre,figure,img');
    for (const b of blocks) if (b.getBoundingClientRect().bottom > er.top + 8) return 'epubcfi(' + spineStep(RD.spine) + part(b, 0) + ')';
    return '';
  }
  function restoreCfi(cfi) {
    const pc = parseCfi(cfi);
    if (!pc || pc.spine !== RD.spine) return;
    const [n, o] = pointOf(pc.parts[0], true);
    let rect;
    try {
      const r = document.createRange(); r.setStart(n, o);
      r.setEnd(n, n.nodeType === 3 ? Math.min(o + 1, n.length) : o);
      rect = r.getClientRects()[0];
    } catch (e) {}
    if (!rect) rect = (n.nodeType === 3 ? n.parentElement : n).getBoundingClientRect();
    el.scrollTop += rect.top - el.getBoundingClientRect().top - 12;
  }
  RD.captureAnchor = () => { if (RD.doc && el.isConnected) { pendingAnchor = currentCfi(); if (!pendingAnchor) pendingAnchor = null; } };
  RD.restoreAnchor = () => {
    const a = pendingAnchor; pendingAnchor = null;
    if (!a || !el.isConnected) return;
    restoreCfi(a);
    onScroll();
  };
  RD.currentCfi = currentCfi;
  RD.reanchor = () => { if (RD.doc && RD.doc.lastCfi && el.isConnected) { pendingAnchor = RD.doc.lastCfi; RD.restoreAnchor(); } };

  /* ---------- 劃線 ---------- */
  function wrapRange(range, id, color) {
    const root = range.commonAncestorContainer.nodeType === 3 ? range.commonAncestorContainer.parentNode : range.commonAncestorContainer;
    const list = [];
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let t;
    while ((t = w.nextNode())) if (range.intersectsNode(t)) list.push(t);
    if (root.nodeType === 3) list.push(root);
    const sC = range.startContainer, sO = range.startOffset, eC = range.endContainer, eO = range.endOffset;
    list.forEach((tn) => {
      const s = tn === sC ? sO : 0, e = tn === eC ? eO : tn.length;
      if (e <= s) return;
      if (!/\S/.test(tn.data.slice(s, e))) return;
      if (e < tn.length) tn.splitText(e);
      const mid = s > 0 ? tn.splitText(s) : tn;
      const m = document.createElement('mark');
      m.className = 'hl hl-' + color;
      m.setAttribute('data-hl', id);
      mid.parentNode.insertBefore(m, mid);
      m.appendChild(mid);
    });
  }
  function findText(q) {
    if (!q) return null;
    const full = content.textContent;
    let idx = full.indexOf(q);
    if (idx < 0) return null;
    const [sn, so] = textPos(content, idx, true), [en, eo] = textPos(content, idx + q.length, false);
    const r = document.createRange(); r.setStart(sn, so); r.setEnd(en, eo);
    return r;
  }
  function applyHighlights() {
    if (!RD.doc) return;
    A.docHls(RD.doc.id).filter((h) => h.spine === RD.spine).forEach((h) => {
      let r = h.cfiRange ? rangeFromCfi(h.cfiRange) : null;
      if (r && h.quotedText && r.toString().replace(/\s/g, '') !== h.quotedText.replace(/\s/g, '')) r = null;
      if (!r) {
        r = findText(h.quotedText);
        if (r) { h.cfiRange = rangeCfi(r); R.db.put('highlights', h); }
      }
      if (r) wrapRange(r, h.id, h.color);
    });
  }
  RD.removeHighlight = (id) => {
    content.querySelectorAll('mark[data-hl="' + id + '"]').forEach((m) => m.replaceWith(...m.childNodes));
    content.normalize();
  };
  RD.recolor = (id, color) => content.querySelectorAll('mark[data-hl="' + id + '"]').forEach((m) => (m.className = 'hl hl-' + color));
  RD.scrollToHighlight = (id) => {
    const m = content.querySelector('mark[data-hl="' + id + '"]');
    if (!m) return;
    el.scrollTop += m.getBoundingClientRect().top - el.getBoundingClientRect().top - el.clientHeight / 3;
    m.classList.add('flash');
    setTimeout(() => m.classList.remove('flash'), 1600);
  };

  /* ---------- 選取迷你工具列 ---------- */
  const pop = document.createElement('div');
  pop.className = 'sel-pop';
  pop.hidden = true;
  document.body.appendChild(pop);
  let selRange = null, popHl = null;
  function hidePop() { pop.hidden = true; selRange = null; popHl = null; }
  RD.hidePop = hidePop;
  function place(rect, below) {
    pop.hidden = false;
    const pw = pop.offsetWidth, ph = pop.offsetHeight;
    let x = rect.left + rect.width / 2 - pw / 2, y = below ? rect.bottom + 14 : rect.top - ph - 10;
    if (y < 8) y = rect.bottom + 10;
    if (y + ph > innerHeight - 8) y = Math.max(8, rect.top - ph - 10);
    pop.style.left = U.clamp(x, 8, innerWidth - pw - 8) + 'px';
    pop.style.top = y + 'px';
  }
  const COLORS = ['yellow', 'blue', 'green', 'pink'];
  const colorBtns = (cur) => COLORS.map((c) => '<button class="sp-dot hl-' + c + (cur === c ? ' on' : '') + '" data-sp="color" data-color="' + c + '" title="螢光筆：' + ({ yellow: '黃', blue: '藍', green: '綠', pink: '粉' })[c] + '"></button>').join('');
  function showSelPop(range, below) {
    if (!pop.hidden && selRange && selRange.toString() === range.toString()) return;
    selRange = range.cloneRange(); popHl = null;
    const threads = S.prefs.uiMode === 'threads';
    pop.innerHTML = colorBtns() + '<span class="sp-sep"></span>' +
      '<button data-sp="annotate" title="加入行內批註">' + R.ic('note', 18) + '<span>批註</span></button>' +
      '<button data-sp="quote" title="' + (threads ? '劃線即時轉發至串文' : '引用此段至文末筆記串') + '">' + R.ic('quote', 18) + '<span>' + (threads ? '轉發至串文' : '引用') + '</span></button>' +
      '<button data-sp="dict" title="查詢術語詞典">' + R.ic('dict', 18) + '<span>詞典</span></button>';
    place(range.getBoundingClientRect(), below);
  }
  function showHlPop(mark) {
    const id = mark.getAttribute('data-hl');
    const h = A.hl(id); if (!h) return;
    popHl = h; selRange = null;
    pop.innerHTML = colorBtns(h.color) + '<span class="sp-sep"></span>' +
      '<button data-sp="annotate">' + R.ic('note', 18) + '<span>批註</span></button>' +
      '<button data-sp="quote">' + R.ic('quote', 18) + '<span>' + (S.prefs.uiMode === 'threads' ? '轉發至串文' : '引用') + '</span></button>' +
      '<button data-sp="delete" title="刪除劃線">' + R.ic('trash', 18) + '</button>';
    place(mark.getBoundingClientRect());
  }
  function makeHighlight(color) {
    if (popHl) return popHl;
    if (!selRange) return null;
    const text = selRange.toString().replace(/\s+/g, ' ').trim();
    if (!text) return null;
    const cfi = rangeCfi(selRange);
    const h = A.addHighlight({
      bookId: RD.doc.id, spine: RD.spine, cfiRange: cfi, chapterTitle: RD.chapterTitle(), quotedText: text,
      pageLabel: '§' + (RD.spine + 1) + ' · ' + Math.round(RD.progress()) + '%', color: color || 'yellow',
    });
    wrapRange(selRange, h.id, h.color);
    getSelection().removeAllRanges();
    return h;
  }
  pop.addEventListener('mousedown', (e) => e.preventDefault());
  pop.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sp]'); if (!b) return;
    const act = b.dataset.sp;
    if (act === 'color') {
      if (popHl) { A.updateHighlight(popHl.id, { color: b.dataset.color }); RD.recolor(popHl.id, b.dataset.color); }
      else makeHighlight(b.dataset.color);
      hidePop();
    } else if (act === 'delete') { const id = popHl.id; hidePop(); A.deleteHighlight(id); }
    else if (act === 'annotate') { const r = (selRange || (popHl && content.querySelector('mark[data-hl="' + popHl.id + '"]'))); const rect = r && r.getBoundingClientRect(); const h = makeHighlight('yellow'); hidePop(); if (h) annotate(h, rect); }
    else if (act === 'quote') { const h = makeHighlight('yellow'); hidePop(); if (h) R.ui.quoteToThread(h); }
    else if (act === 'dict') { const t = selRange ? selRange.toString().trim() : ''; hidePop(); getSelection().removeAllRanges(); R.ui.lookup(t); }
  });
  content.addEventListener('mouseup', () => setTimeout(() => {
    const s = getSelection();
    if (!s.rangeCount || s.isCollapsed) return;
    const r = s.getRangeAt(0);
    if (!content.contains(r.commonAncestorContainer)) return;
    if (!r.toString().trim()) return;
    showSelPop(r);
  }, 10));
  content.addEventListener('click', (e) => {
    const m = e.target.closest('mark[data-hl]');
    if (m && getSelection().isCollapsed) { showHlPop(m); return; }
    const a = e.target.closest('a[data-epub-href]');
    if (a) {
      e.preventDefault();
      const t = RD.src.resolveHref(a.getAttribute('data-epub-href'));
      if (t.spine >= 0) RD.go(t.spine, t.frag);
      return;
    }
    const an = e.target.closest('.ann-mark,.ann-fn');
    if (an && getSelection().isCollapsed) { if (annFor === an) hideAnn(); else showAnn(an); return; }
    const att = e.target.closest('.att');
    const img = att ? att.querySelector('img') : e.target.closest('img');
    if (img) lightbox(img.src);
  });
  /* 觸控裝置：放開選取後以 selectionchange 浮出工具列；分頁模式支援左右滑動翻頁 */
  const coarse = matchMedia('(pointer: coarse)').matches;
  document.addEventListener('selectionchange', U.debounce(() => {
    if (!coarse) return;
    const s = getSelection();
    if (!s.rangeCount || s.isCollapsed) return;
    const r = s.getRangeAt(0);
    if (!content.contains(r.commonAncestorContainer) || !r.toString().trim()) return;
    showSelPop(r, true);
  }, 450));
  /* 評注：文內懸浮方塊（滑鼠移入或點擊／輕觸顯示） */
  const annPop = document.createElement('div');
  annPop.className = 'ann-pop';
  annPop.hidden = true;
  annPop.setAttribute('role', 'tooltip');
  document.body.appendChild(annPop);
  let annFor = null, annT = 0;
  function showAnn(node) {
    clearTimeout(annT);
    if (annFor) annFor.classList.remove('on');
    annFor = node;
    node.classList.add('on');
    annPop.innerHTML = '<div class="ann-pop-h">' + (node.classList.contains('ann-fn') ? '註 ' + U.esc(node.textContent) : '評注') + '</div><div class="md">' + U.md(node.getAttribute('data-note') || '', { annot: true, softWrap: true }) + '</div>';
    annPop.hidden = false;
    const r = node.getBoundingClientRect(), w = annPop.offsetWidth, h = annPop.offsetHeight;
    let y = r.bottom + 8;
    if (y + h > innerHeight - 8) y = r.top - h - 8;
    annPop.style.left = U.clamp(r.left + r.width / 2 - w / 2, 8, innerWidth - w - 8) + 'px';
    annPop.style.top = Math.max(8, y) + 'px';
  }
  function hideAnn() { clearTimeout(annT); if (annFor) annFor.classList.remove('on'); annFor = null; annPop.hidden = true; }
  RD.hideAnn = hideAnn;
  content.addEventListener('mouseover', (e) => {
    if (coarse) return;
    const a = e.target.closest('.ann-mark,.ann-fn');
    if (a && a !== annFor) { clearTimeout(annT); annT = setTimeout(() => showAnn(a), 120); }
  });
  content.addEventListener('mouseout', (e) => {
    if (coarse) return;
    const a = e.target.closest('.ann-mark,.ann-fn');
    if (a && !a.contains(e.relatedTarget) && !annPop.contains(e.relatedTarget)) { clearTimeout(annT); annT = setTimeout(hideAnn, 250); }
  });
  annPop.addEventListener('mouseenter', () => clearTimeout(annT));
  annPop.addEventListener('mouseleave', () => { if (!coarse) annT = setTimeout(hideAnn, 250); });
  content.addEventListener('keydown', (e) => { const a = e.target.closest && e.target.closest('.ann-mark,.ann-fn'); if (a && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); showAnn(a); } });
  el.addEventListener('scroll', () => { if (!annPop.hidden) hideAnn(); }, { passive: true });
  document.addEventListener('mousedown', (e) => { if (!annPop.hidden && !annPop.contains(e.target) && !e.target.closest('.ann-mark,.ann-fn')) hideAnn(); });

  let tx = null, ty = 0;
  el.addEventListener('touchstart', (e) => { if (e.touches.length === 1) { tx = e.touches[0].clientX; ty = e.touches[0].clientY; } }, { passive: true });
  el.addEventListener('touchend', (e) => {
    if (tx == null || S.prefs.readingFlow !== 'paginated' || !getSelection().isCollapsed) { tx = null; return; }
    const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
    tx = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) RD.page(dx < 0 ? 1 : -1);
  }, { passive: true });
  document.addEventListener('mousedown', (e) => { if (!pop.hidden && !pop.contains(e.target) && !e.target.closest('mark[data-hl]')) hidePop(); });

  /* 行內批註小視窗 */
  function annotate(h, rect) {
    const box = document.createElement('div');
    box.className = 'anno-pop';
    box.innerHTML = '<div class="anno-q">' + U.esc(h.quotedText.slice(0, 80)) + (h.quotedText.length > 80 ? '…' : '') + '</div><textarea data-wiki placeholder="寫下行內批註（支援 Markdown 與 [[雙向連結]]）"></textarea><div class="anno-btns"><button class="btn-text" data-a="0">取消</button><button class="btn-fill" data-a="1">儲存批註</button></div>';
    document.body.appendChild(box);
    const r = rect || { left: innerWidth / 2 - 160, bottom: innerHeight / 3, top: innerHeight / 3 };
    box.style.left = U.clamp(r.left, 8, innerWidth - 348) + 'px';
    box.style.top = U.clamp(r.bottom + 8, 8, innerHeight - 220) + 'px';
    const ta = box.querySelector('textarea'); ta.focus();
    const close = () => box.remove();
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      if (b.dataset.a === '1' && ta.value.trim()) { A.addNote({ bookId: h.bookId, highlightId: h.id, contentMarkdown: ta.value.trim() }); U.toast('已加入批註'); }
      close();
    });
    ta.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) box.querySelector('[data-a="1"]').click(); });
  }

  function lightbox(src) {
    const lb = document.createElement('div');
    lb.className = 'lightbox';
    lb.innerHTML = '<img alt="">';
    lb.querySelector('img').src = src;
    lb.addEventListener('click', () => lb.remove());
    document.body.appendChild(lb);
  }

  /* ---------- 書內搜尋（跨章節） ---------- */
  RD.search = async (q) => {
    q = q.trim(); if (!q || !RD.src) return [];
    const out = [];
    for (let i = 0; i < RD.src.spineCount && out.length < 60; i++) {
      let text = '';
      try { const n = await RD.src.load(i); text = n.textContent.replace(/\s+/g, ' '); } catch (e) { continue; }
      const low = text.toLowerCase(), ql = q.toLowerCase();
      let idx = low.indexOf(ql), nth = 0;
      while (idx >= 0 && out.length < 60) {
        out.push({ spine: i, nth, title: RD.src.titleOf(i), before: text.slice(Math.max(0, idx - 30), idx), hit: text.substr(idx, q.length), after: text.slice(idx + q.length, idx + q.length + 40) });
        idx = low.indexOf(ql, idx + q.length); nth++;
      }
    }
    return out;
  };
  RD.goToText = async (spine, q, nth) => {
    if (spine !== RD.spine) await RD.renderSpine(spine);
    const full = content.textContent.toLowerCase(), ql = q.toLowerCase();
    let idx = -1;
    for (let k = 0; k <= nth; k++) { idx = full.indexOf(ql, idx + 1); if (idx < 0) return; }
    const [sn, so] = textPos(content, idx, true), [en, eo] = textPos(content, idx + q.length, false);
    const r = document.createRange(); r.setStart(sn, so); r.setEnd(en, eo);
    const rect = r.getBoundingClientRect();
    el.scrollTop += rect.top - el.getBoundingClientRect().top - el.clientHeight / 3;
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  };

  RD.applyPaper(S.prefs.paperSurface);
  RD.applyFont(S.prefs.readingFont);
})();
