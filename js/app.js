/* 應用程式殼層：依 uiMode 切換殼層、事件委派、選單、快捷鍵、匯入、[[ 自動補全、番茄鐘 */
(function () {
  const U = R.u, S = R.S, A = R.A, ic = R.ic, esc = U.esc;
  const root = document.getElementById('app');
  const overlay = document.getElementById('overlay-root');
  const ui = (R.ui = {});
  const mode = () => S.prefs.uiMode;

  /* ---------- 渲染 ---------- */
  R.app = {
    render() {
      const keep = {};
      root.querySelectorAll('[data-keep-scroll]').forEach((e) => (keep[e.dataset.keepScroll] = e.scrollTop));
      const ae = document.activeElement;
      const focus = ae && ae.id && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA') ? { id: ae.id, s: ae.selectionStart, e: ae.selectionEnd } : null;
      R.reader.beforeRender();
      document.documentElement.setAttribute('data-ui-theme', mode());
      const fav = document.getElementById('favicon');
      if (fav) { const f = mode() === 'gmail' ? 'icons/favicon-32.png?v=28' : 'icons/threadread-32.png?v=28'; if (fav.getAttribute('href') !== f) fav.setAttribute('href', f); }
      const tc = document.querySelector('meta[name="theme-color"]');
      if (tc) tc.content = mode() === 'gmail' ? '#F6F8FC' : '#FFFFFF';
      root.innerHTML = mode() === 'gmail' ? R.gmail.render() : R.threads.render();
      const unread = A.counts().inbox, od = S.open.docId && A.doc(S.open.docId);
      document.title = mode() === 'gmail' ? (od ? od.title + ' - ' : '收件匣' + (unread ? ' (' + unread + ')' : '') + ' - ') + 'Jmail' : (od ? od.title + ' • ' : '') + 'ThreadRead';
      root.querySelectorAll('[data-keep-scroll]').forEach((e) => { if (keep[e.dataset.keepScroll] != null) e.scrollTop = keep[e.dataset.keepScroll]; });
      const host = document.getElementById('reader-host');
      const d = S.open.docId && A.doc(S.open.docId);
      if (host && d) {
        if (mode() === 'gmail') { R.reader.setBefore(R.gmail.readerBefore(d)); R.reader.setAfter(R.gmail.readerAfter(d)); }
        else { R.reader.setBefore(R.threads.readerBefore(d)); R.reader.setAfter(''); }
        R.reader.mount(host);
      }
      if (focus) {
        const n = document.getElementById(focus.id);
        if (n) { n.focus({ preventScroll: true }); try { n.setSelectionRange(focus.s, focus.e); } catch (e) {} }
      }
      document.querySelectorAll('textarea.t-ta').forEach(autosize);
      renderMenu();
    },
  };
  function autosize(ta) { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight + 2, 320) + 'px'; }

  /* ---------- 浮動選單 ---------- */
  ui.closeMenus = () => { S.ui.menu = null; };
  function openMenu(kind, btn) {
    const r = btn.getBoundingClientRect();
    if (S.ui.menu && S.ui.menu.kind === kind && S.ui.menu.anchor === btn.dataset.ids + btn.dataset.id) { S.ui.menu = null; R.emit(); return; }
    S.ui.menu = { kind, x: r.left, y: r.bottom + 6, right: innerWidth - r.right, ids: (btn.dataset.ids || '').split(',').filter(Boolean), id: btn.dataset.id, anchor: btn.dataset.ids + btn.dataset.id, up: r.top > innerHeight * 0.6, top: r.top };
    R.emit();
  }
  function renderMenu() {
    const m = S.ui.menu;
    if (!m) { overlay.innerHTML = ''; return; }
    let html = '';
    const item = (act, label, extra, icon) => '<button class="mi" data-act="' + act + '" ' + (extra || '') + '>' + (icon ? ic(icon, 18) : '') + '<span>' + label + '</span></button>';
    if (m.kind === 'prefs') {
      html = '<div class="mh">閱讀字級</div>' + R.v.tierSeg('wide') + '<div class="mh">閱讀字體</div>' + R.v.fontSeg() + '<div class="mh">護眼底色</div>' + R.v.paperSeg() + '<div class="mh">閱讀流</div>' + R.v.flowSeg() + '<p class="mnote">快捷鍵 Ctrl/Cmd + 1 / 2 / 3（或 Alt + 1 / 2 / 3）</p>';
    } else if (m.kind === 'tierpop') {
      html = '<div class="t-tierpop">' + [['sm', 'A-', '15px'], ['md', 'A', '18px'], ['lg', 'A+', '22px']].map(([k, l, s]) => '<button class="' + (S.prefs.fontSizeTier === k ? 'on' : '') + '" data-act="tier" data-tier="' + k + '"><b>' + l + '</b><small>' + s + '</small></button>').join('') + '</div>';
    } else if (m.kind === 'settings') {
      html = '<div class="mh">設定</div>' + item('pick-vault', '匯入 Obsidian 資料夾', '', 'layers') + item('set-export', '匯出全部筆記為 Markdown', '', 'copy') + item('set-shortcuts', '鍵盤快捷鍵', '', 'type') + item('set-reset', '重設為範例資料', '', 'refresh') +
        '<p class="mnote">' + (R.db.persistent ? '書庫、劃線與筆記保存在此瀏覽器的 IndexedDB 中。' : '此環境無法使用瀏覽器儲存，資料只在本次開啟期間有效。') + '</p>';
    } else if (m.kind === 'filter') {
      const f = S.ui.g.filters;
      const opt = (k, v, l) => '<button class="fchip' + (f[k] === v ? ' on' : '') + '" data-act="flt" data-k="' + k + '" data-v="' + v + '">' + l + '</button>';
      html = '<div class="mh">閱讀狀態</div><div class="frow">' + opt('status', '', '全部') + opt('status', 'unread', '未讀') + opt('status', 'reading', '閱讀中') + opt('status', 'done', '已讀完') + '</div>' +
        '<div class="mh">預估時長</div><div class="frow">' + opt('len', '', '不限') + opt('len', 's', '< 15 分') + opt('len', 'm', '15–60 分') + opt('len', 'l', '> 1 小時') + '</div>' +
        '<div class="mh">格式</div><div class="frow">' + opt('format', '', '全部') + opt('format', 'epub', 'EPUB') + opt('format', 'pdf', 'PDF') + opt('format', 'md', 'MD') + opt('format', 'web', 'WEB') + '</div>' +
        '<div class="mh">標籤（可多選交集）</div><div class="frow">' + S.tags.map((t) => '<button class="chip tc-' + t.color + (S.ui.g.tagFilter.includes(t.id) ? ' on' : ' off') + '" data-act="flt-tag" data-id="' + t.id + '">' + esc(t.name) + '</button>').join('') + '</div>' +
        '<div class="mfoot"><button class="btn-text sm" data-act="clear-filter">清除全部</button></div>';
    } else if (m.kind === 'selmenu') {
      html = item('sm', '全選', 'data-v="all"') + item('sm', '取消選取', 'data-v="none"') + item('sm', '已讀', 'data-v="read"') + item('sm', '未讀', 'data-v="unread"') + item('sm', '星標', 'data-v="star"');
    } else if (m.kind === 'snooze') {
      const d = new Date(); const tm = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 8); const nw = new Date(d.getFullYear(), d.getMonth(), d.getDate() + ((8 - d.getDay()) % 7 || 7), 8);
      html = '<div class="mh">延後至…（間隔複習）</div>' + item('snz', '明天<small>' + U.fmtDate(tm.toISOString()) + ' 08:00</small>', 'data-t="' + tm.toISOString() + '"', 'clock') + item('snz', '下週<small>' + U.fmtDate(nw.toISOString()) + ' 08:00</small>', 'data-t="' + nw.toISOString() + '"', 'clock') +
        '<div class="mcustom"><input type="date" id="snz-date" min="' + U.localDate() + '"><button class="btn-fill sm" data-act="snz-custom">排程</button></div>';
    } else if (m.kind === 'tagpick') {
      const docs = m.ids.map(A.doc).filter(Boolean);
      html = '<div class="mh">加上標籤</div>' + S.tags.map((t) => { const all = docs.every((d) => d.tagIds.includes(t.id)); return '<button class="mi" data-act="tp" data-id="' + t.id + '"><span class="cbx' + (all ? ' on' : '') + '">' + (all ? ic('check', 12) : '') + '</span><i class="dot tc-' + t.color + '"></i><span>' + esc(t.name) + '</span></button>'; }).join('') +
        '<div class="mcustom"><input id="tp-new" placeholder="新標籤…" autocomplete="off"><button class="btn-fill sm" data-act="tp-new">建立</button></div>';
    } else if (m.kind === 'tmore') {
      const d = A.doc(m.id);
      html = item('tm-open', '開啟' + (d.format === 'epub' ? ' EPUB ' : '') + '全文', '', 'book') + item('tm-copy', '複製引用', '', 'copy') + item('tm-archive', d.status === 'archived' ? '移回動態流' : '封存', '', 'archive') + item('tm-delete', '刪除', '', 'trash');
    } else if (m.kind === 'tfilter') {
      html = '<div class="mh">依標籤</div><div class="frow">' + S.tags.map((t) => '<button class="fchip' + (S.ui.t.filterTag === t.id ? ' on' : '') + '" data-act="tf-tag" data-id="' + t.id + '">' + esc(t.name) + '</button>').join('') + '</div>' +
        '<div class="mh">依書籍</div>' + S.docs.filter((d) => d.status === 'inbox' || d.isStarred).map((d) => '<button class="mi' + (S.ui.t.filterDoc === d.id ? ' on' : '') + '" data-act="tf-doc" data-id="' + d.id + '"><span>' + esc(d.title) + '</span></button>').join('') +
        '<div class="mfoot"><button class="btn-text sm" data-act="tf-clear">清除篩選</button></div>';
    } else if (m.kind === 'tools') {
      html = item('drawer', 'EPUB 目錄（TOC）', 'data-k="toc"', 'toc') + item('drawer', '雙向連結', 'data-k="links"', 'link') + item('drawer', '番茄鐘', 'data-k="pomo"', 'timer') + item('drawer', '術語詞典', 'data-k="dict"', 'dict') +
        '<div class="mh">閱讀字級</div>' + R.v.tierSeg('wide') + '<div class="mh">閱讀字體</div>' + R.v.fontSeg() + '<div class="mh">護眼底色</div>' + R.v.paperSeg() +
        '<div class="mfoot">' + item('mode', '切換至 ThreadRead', 'data-mode="threads"', 'swap') + '</div>';
    } else if (m.kind === 'mailinfo') {
      const d = A.doc(m.id), src = R.reader.src, sp = R.reader.spine;
      const row = (k, v) => '<tr><th>' + k + '</th><td>' + v + '</td></tr>';
      html = '<table class="mi-tbl">' + row('寄件者：', '<b>' + esc(d.author) + '</b>' + (d.source ? ' &lt;' + esc(d.source) + '&gt;' : '')) + row('收件者：', esc(A.profile().name)) +
        row('日期：', esc(new Date(d.createdAt || d.updatedAt || Date.now()).toLocaleString('zh-TW', { dateStyle: 'long', timeStyle: 'short' }))) +
        row('主旨：', esc(src ? (sp > 0 ? '回覆：' : '') + src.titleOf(sp) : d.title)) + row('郵件串：', esc(d.title)) +
        row('進度：', (src ? '第 ' + (sp + 1) + ' / ' + src.spineCount + ' 封 · ' : '') + Math.round(R.reader.progress()) + '%') + row('格式：', d.format.toUpperCase() + (d.pageCount ? ' · ' + d.pageCount + ' 頁' : '')) + '</table>';
    } else if (m.kind === 'quotepick') {
      html = '<div class="mh">引用書庫文獻</div>' + S.docs.filter((d) => d.status !== 'draft').map((d) => '<button class="mi" data-act="qp" data-id="' + d.id + '"><span>' + esc(d.title) + '<small>' + esc(d.author) + '</small></span></button>').join('');
    }
    overlay.innerHTML = '<div class="menu ' + m.kind + '" role="menu">' + html + '</div>';
    const el = overlay.firstChild;
    const w = el.offsetWidth, h = el.offsetHeight;
    let x = m.x; if (x + w > innerWidth - 8) x = innerWidth - w - 8;
    let y = m.y; if (y + h > innerHeight - 8) y = Math.max(8, m.top - h - 6);
    el.style.left = Math.max(8, x) + 'px'; el.style.top = y + 'px';
  }

  /* ---------- 撰寫流程（兩殼層共用草稿） ---------- */
  const blankDraft = () => ({ title: '', tagIds: [], blocks: [''], quote: null, replyTo: null, docId: null });
  const draftEmpty = () => { const d = S.drafts.compose; return !d.blocks.some((b) => b.trim()) && !d.title.trim() && !d.quote; };
  ui.openCompose = (tab, preset) => {
    if (preset) S.drafts.compose = Object.assign(blankDraft(), preset);
    if (mode() === 'gmail') S.ui.g.compose = { tab: tab || 'note', min: false, max: false };
    else S.ui.t.modal = true;
    A.saveDrafts();
    R.emit();
    setTimeout(() => { const n = document.getElementById(mode() === 'gmail' ? (tab === 'import' ? 'g-url' : 'c-body') : 'tb-0'); if (n) n.focus(); }, 30);
  };
  ui.openComposeFor = (d) => ui.openCompose('note', { title: d.title, tagIds: d.tagIds.slice(), blocks: [d.noteBody || ''], quote: d.quote || null, docId: d.id });
  ui.closeCompose = (keepDraft) => {
    const dr = S.drafts.compose;
    if (keepDraft && !draftEmpty() && !dr.replyTo) {
      A.saveNoteDoc({ id: dr.docId, title: dr.title, body: dr.blocks.join('\n\n'), tagIds: dr.tagIds, status: 'draft', quote: dr.quote });
      U.toast('已存為草稿筆記');
    }
    S.drafts.compose = blankDraft();
    S.ui.g.compose = null; S.ui.t.modal = false;
    A.saveDrafts(); R.emit();
  };
  ui.postCompose = () => {
    const dr = S.drafts.compose;
    const blocks = dr.blocks.map((b) => b.trim()).filter(Boolean);
    if (!blocks.length && !dr.quote) { U.toast('內容是空的'); return; }
    if (dr.replyTo) {
      const { docId, noteId, paraKey, paraText } = dr.replyTo;
      blocks.forEach((b, i) => A.addNote({ bookId: docId, parentNoteId: noteId || null, paraKey: i === 0 ? paraKey : undefined, paraText: i === 0 ? paraText : undefined, highlightId: i === 0 && dr.quote && dr.quote.docId === docId ? dr.quote.hlId : undefined, contentMarkdown: b }));
      if (noteId && !S.ui.t.expanded.includes(noteId)) S.ui.t.expanded.push(noteId);
    } else {
      const d = A.saveNoteDoc({ id: dr.docId, title: dr.title, body: blocks[0] || '', tagIds: dr.tagIds, status: 'inbox', quote: dr.quote });
      blocks.slice(1).forEach((b) => A.addNote({ bookId: d.id, contentMarkdown: b }));
    }
    S.drafts.compose = blankDraft();
    S.ui.g.compose = null; S.ui.t.modal = false;
    A.saveDrafts(); R.emit();
    U.toast(mode() === 'threads' ? '已發佈' : '已傳送');
  };

  ui.quoteToThread = (h) => {
    if (mode() === 'gmail') {
      S.drafts.pendingQuote[h.bookId] = h.id; S.ui.g.replyOpen = true; A.saveDrafts(); R.emit();
      setTimeout(() => { const ta = document.getElementById('g-reply'); if (ta) { ta.scrollIntoView({ block: 'center' }); ta.focus({ preventScroll: true }); } }, 60);
    } else ui.openCompose('note', { quote: { docId: h.bookId, hlId: h.id }, replyTo: { docId: h.bookId, noteId: null } });
  };
  ui.lookup = (term) => {
    if (mode() === 'gmail') { S.ui.g.drawer = 'dict'; S.ui.g.glossQ = term; R.emit(); return; }
    glossDialog(term);
  };
  function glossDialog(term) {
    const q = term.toLowerCase();
    const hits = S.glossary.filter((x) => (x.term + x.definition).toLowerCase().includes(q) || q.includes(x.term.toLowerCase()));
    const wrap = document.createElement('div');
    wrap.className = 'dlg-back';
    wrap.innerHTML = '<div class="dlg gloss" role="dialog" aria-modal="true"><h3>' + esc(term) + '</h3>' +
      (hits.length ? hits.map((x) => '<div class="dict-i"><div><b>' + esc(x.term) + '</b></div><p>' + esc(x.definition) + '</p></div>').join('') : '<p class="muted">個人詞庫中還沒有這個詞。</p>') +
      '<textarea id="gd-def" placeholder="寫下定義或個人解釋，加入詞庫"></textarea><div class="dlg-btns"><button class="btn-text" data-r="0">關閉</button><button class="btn-fill" data-r="1">加入詞庫</button></div></div>';
    document.body.appendChild(wrap);
    wrap.addEventListener('click', (e) => {
      const b = e.target.closest('[data-r]');
      if (b && b.dataset.r === '1') { const v = wrap.querySelector('textarea').value.trim(); if (v) { A.addGloss(term, v, S.open.docId); U.toast('已加入詞庫'); } }
      if (b || e.target === wrap) wrap.remove();
    });
    wrap.querySelector('textarea').focus();
  }

  /* ---------- 個人檔案 ---------- */
  function profileDialog() {
    const p = A.profile();
    const wrap = document.createElement('div');
    wrap.className = 'dlg-back';
    wrap.innerHTML = '<div class="dlg pf-dlg" role="dialog" aria-modal="true" aria-label="編輯個人檔案"><h3>編輯個人檔案</h3>' +
      '<label>名稱<input id="pf-name" maxlength="40" autocomplete="off"></label><label>帳號<span class="pf-at">@<input id="pf-handle" maxlength="30" autocomplete="off"></span></label><label>簡介<textarea id="pf-bio" maxlength="160"></textarea></label>' +
      '<div class="dlg-btns"><button class="btn-text" data-r="0">取消</button><button class="btn-fill" data-r="1">完成</button></div></div>';
    wrap.querySelector('#pf-name').value = p.name; wrap.querySelector('#pf-handle').value = p.handle; wrap.querySelector('#pf-bio').value = p.bio;
    document.body.appendChild(wrap);
    wrap.addEventListener('click', (e) => {
      const b = e.target.closest('[data-r]');
      if (b && b.dataset.r === '1') {
        const name = wrap.querySelector('#pf-name').value.trim() || '我';
        const handle = wrap.querySelector('#pf-handle').value.trim().replace(/^@/, '').replace(/[^\w.]/g, '') || 'reader';
        A.setPref('profile', { name, handle, bio: wrap.querySelector('#pf-bio').value.trim() });
        U.toast('個人檔案已更新');
      }
      if (b || e.target === wrap) wrap.remove();
    });
    wrap.querySelector('#pf-name').focus();
  }

  /* ---------- 動態牆：點兩下按讚（愛心彈出） ---------- */
  document.addEventListener('dblclick', (e) => {
    if (mode() !== 'threads') return;
    const body = e.target.closest('.t-body[data-like]');
    if (!body || e.target.closest('button,a,textarea,input,.t-qcard')) return;
    const [kind, id] = body.dataset.like.split(':');
    const on = kind === 'root' ? (A.doc(id) || {}).isStarred : (A.note(id) || {}).isResonated;
    if (!on) (kind === 'root' ? A.toggleStar : A.toggleResonate)(id);
    const r = body.getBoundingClientRect();
    const h = document.createElement('div');
    h.className = 'like-burst';
    h.innerHTML = '<svg width="72" height="72" viewBox="0 0 24 24"><path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z" fill="#FF3040"/></svg>';
    h.style.left = (e.clientX || r.left + r.width / 2) - 36 + 'px';
    h.style.top = (e.clientY || r.top + r.height / 2) - 36 + 'px';
    document.body.appendChild(h);
    setTimeout(() => h.remove(), 800);
    const sel = getSelection(); if (sel) sel.removeAllRanges();
  });

  /* ---------- 收件匣（手機）：左右滑動封存 ---------- */
  let sw = null, swallowClick = false;
  document.addEventListener('touchstart', (e) => {
    if (mode() !== 'gmail' || innerWidth > 599 || e.touches.length !== 1) return;
    const row = e.target.closest('.g-row:not(.q)');
    if (!row || e.target.closest('.star')) return;
    sw = { row, x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0, on: false };
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (!sw) return;
    const dx = e.touches[0].clientX - sw.x, dy = e.touches[0].clientY - sw.y;
    if (!sw.on) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { sw = null; return; }
      if (Math.abs(dx) < 12) return;
      sw.on = true;
      sw.bg = document.createElement('div');
      sw.bg.className = 'g-swipe-bg';
      sw.bg.innerHTML = ic('archive', 22) + ic('archive', 22);
      sw.bg.style.top = sw.row.offsetTop + 'px'; sw.bg.style.height = sw.row.offsetHeight + 'px';
      sw.row.parentNode.insertBefore(sw.bg, sw.row);
      sw.row.classList.add('swiping');
    }
    sw.dx = dx;
    sw.row.style.transform = 'translateX(' + dx + 'px)';
    sw.bg.classList.toggle('arm', Math.abs(dx) > sw.row.offsetWidth * 0.33);
  }, { passive: true });
  document.addEventListener('touchend', () => {
    if (!sw) return;
    const s = sw; sw = null;
    if (!s.on) return;
    swallowClick = true; setTimeout(() => (swallowClick = false), 350);
    const w = s.row.offsetWidth;
    s.row.classList.remove('swiping');
    if (Math.abs(s.dx) > w * 0.33) {
      s.row.style.transition = 'transform .18s ease-out';
      s.row.style.transform = 'translateX(' + (s.dx > 0 ? w : -w) + 'px)';
      setTimeout(() => { s.bg.remove(); A.archiveMany([s.row.dataset.id], 'archived'); }, 180);
    } else {
      s.row.style.transition = 'transform .18s ease-out'; s.row.style.transform = '';
      setTimeout(() => { s.bg.remove(); s.row.style.transition = ''; }, 180);
    }
  });
  document.addEventListener('click', (e) => { if (swallowClick) { e.stopPropagation(); e.preventDefault(); swallowClick = false; } }, true);

  /* ---------- 工具 ---------- */
  const pageDocs = () => { const all = R.gmail.tabDocs(R.gmail.navDocs()); return all.slice(S.ui.g.page * 25, (S.ui.g.page + 1) * 25); };
  const confirmDelete = (ids) => A.deleteDocs(ids);
  function mdWrap(id, a, b) {
    const ta = document.getElementById(id); if (!ta) return;
    const s = ta.selectionStart, e = ta.selectionEnd, v = ta.value;
    if (!b && (a === '> ' || a === '- ')) {
      const ls = v.lastIndexOf('\n', s - 1) + 1;
      ta.value = v.slice(0, ls) + a + v.slice(ls);
      ta.setSelectionRange(s + a.length, e + a.length);
    } else {
      ta.value = v.slice(0, s) + a + v.slice(s, e) + b + v.slice(e);
      ta.setSelectionRange(s + a.length, e + a.length);
    }
    ta.focus();
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  }
  const fileInput = document.createElement('input');
  fileInput.type = 'file'; fileInput.multiple = true; fileInput.accept = '.epub,.pdf,.md,.markdown,.txt'; fileInput.hidden = true;
  document.body.appendChild(fileInput);
  fileInput.addEventListener('change', async () => { await importAndAttach([...fileInput.files]); fileInput.value = ''; });
  async function importAndAttach(files) {
    const out = await A.importFiles(files);
    if (out.length && S.ui.t.modal && mode() === 'threads') { S.drafts.compose.quote = { docId: out[0].id }; R.emit(); }
    if (out.length && S.ui.g.compose && S.ui.g.compose.tab === 'import') { S.ui.g.compose = null; S.ui.g.nav = 'inbox'; S.ui.g.tab = out[0].depthCategory; R.emit(); }
  }
  ui.pickFile = () => fileInput.click();

  /* Obsidian 資料夾匯入 */
  const dirInput = document.createElement('input');
  dirInput.type = 'file'; dirInput.multiple = true; dirInput.hidden = true;
  dirInput.setAttribute('webkitdirectory', ''); dirInput.setAttribute('directory', '');
  document.body.appendChild(dirInput);
  dirInput.addEventListener('change', async () => { const files = [...dirInput.files]; dirInput.value = ''; await importVault(files); });
  ui.pickVault = () => { S.ui.menu = null; R.emit(); dirInput.click(); };
  function askVault(files) {
    const md = files.filter((f) => /\.md$/i.test(f.name));
    const folders = new Set(md.map((f) => String(f._rel || f.webkitRelativePath || '').split('/').slice(1, -1)[0]).filter(Boolean));
    const existing = new Set(S.docs.filter((d) => d.vaultPath).map((d) => d.vaultPath));
    return new Promise((res) => {
      const wrap = document.createElement('div');
      wrap.className = 'dlg-back';
      wrap.innerHTML = '<div class="dlg" role="dialog" aria-modal="true"><h3>匯入 Obsidian 資料夾</h3><p>找到 <b>' + md.length + '</b> 篇筆記、' + folders.size + ' 個資料夾。每個資料夾會成為一個標籤，[[雙向連結]]、別名與 callout 都會保留。' +
        (existing.size ? '<br>已匯入過的筆記會依檔案路徑就地更新，不會重複。' : '') + '</p><p class="muted">要把新筆記放在哪裡？</p>' +
        '<div class="dlg-btns col"><button class="btn-fill" data-r="archived">已讀歸檔（建議，不佔用待讀清單）</button><button class="btn-text" data-r="inbox">待讀清單</button><button class="btn-text" data-r="">取消</button></div></div>';
      document.body.appendChild(wrap);
      wrap.addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (b || e.target === wrap) { wrap.remove(); res(b ? b.dataset.r : ''); } });
    });
  }
  async function importVault(files) {
    if (!files.length) return;
    const status = await askVault(files);
    if (!status) return;
    const r = await R.vault.import(files, { status });
    if (r.added && mode() === 'gmail') { S.ui.g.compose = null; S.ui.search = ''; S.ui.g.tagFilter = []; S.ui.g.nav = status === 'inbox' ? 'inbox' : 'archived'; S.ui.g.tab = 'short'; S.ui.g.page = 0; R.emit(); }
  }

  /* ---------- 點擊事件委派 ---------- */
  function paraAct(b, f) {
    const [bookId, spine] = b.dataset.pk.split('|');
    A.paraToggle(b.dataset.pk, f, { d: bookId, s: +spine, t: R.reader.paraText(b.dataset.pk).slice(0, 90) });
  }
  const H = {
    mode: (b) => A.setMode(b.dataset.mode),
    menu: (b) => openMenu(b.dataset.menu, b),
    'g-collapse': () => { if (innerWidth < 1024) { S.ui.g.navOpen = !S.ui.g.navOpen; R.emit(); } else A.setPref('sidebarCollapsed', !S.prefs.sidebarCollapsed); },
    scrim: () => { S.ui.g.navOpen = false; S.ui.g.drawer = null; R.emit(); },
    'em-go': (b) => R.reader.go(+b.dataset.spine),
    'em-older': () => { S.ui.g.showOlder = true; R.emit(); },
    'em-later': () => { S.ui.g.showLater = true; R.emit(); },
    'forward': () => {
      const d = A.doc(S.open.docId), src = R.reader.src; if (!d || !src) return;
      const body = document.querySelector('.rd-content'), sp = R.reader.spine;
      U.copy('---------- 轉寄的郵件 ----------\n寄件者：' + d.author + (d.source ? ' <' + d.source + '>' : '') + '\n主旨：' + (sp > 0 ? '回覆：' : '') + src.titleOf(sp) + '\n郵件串：' + d.title + '\n收件者：' + A.profile().name + '\n\n' + (body ? body.innerText.trim() : ''), '已複製郵件內容，可貼上轉寄');
    },
    'pf-tab': (b) => { S.ui.t.pfTab = b.dataset.tab; R.emit(); },
    'pf-edit': () => profileDialog(),
    'att-open': (b) => { const a = R.reader.attachments[+b.dataset.n]; if (a) R.reader.lightbox(a.src); },
    'clear-search': () => { S.ui.search = ''; R.emit(); },
    'pick-file': () => ui.pickFile(),
    'pick-vault': () => ui.pickVault(),
    nav: (b) => { S.ui.g.navOpen = false; S.ui.g.nav = b.dataset.nav; S.ui.search = ''; S.ui.g.tagFilter = []; S.ui.g.page = 0; S.ui.g.selected = []; if (S.ui.g.tab === 'quotes' && b.dataset.nav === 'drafts') S.ui.g.tab = 'deep'; if (S.ui.g.view === 'reader') A.closeDoc(); R.emit(); },
    'tag-filter': (b, e) => {
      const id = b.dataset.id, tf = S.ui.g.tagFilter;
      if (e.ctrlKey || e.metaKey) S.ui.g.tagFilter = tf.includes(id) ? tf.filter((x) => x !== id) : tf.concat(id);
      else S.ui.g.tagFilter = tf.length === 1 && tf[0] === id ? [] : [id];
      S.ui.g.nav = 'all'; S.ui.g.page = 0; S.ui.g.navOpen = false;
      if (S.ui.g.view === 'reader') A.closeDoc();
      R.emit();
    },
    'add-tag': () => { S.ui.g.addingTag = !S.ui.g.addingTag; R.emit(); setTimeout(() => { const n = document.getElementById('g-newtag'); n && n.focus(); }, 20); },
    compose: (b) => ui.openCompose(b.dataset.tab),
    sel: (b) => { const id = b.dataset.id, s = S.ui.g.selected; S.ui.g.selected = s.includes(id) ? s.filter((x) => x !== id) : s.concat(id); R.emit(); },
    'sel-all': () => { const ids = pageDocs().map((d) => d.id); const all = ids.every((id) => S.ui.g.selected.includes(id)); S.ui.g.selected = all ? [] : ids; R.emit(); },
    sm: (b) => {
      const docs = pageDocs(), v = b.dataset.v;
      S.ui.g.selected = docs.filter((d) => v === 'all' || (v === 'read' && !d.isUnread) || (v === 'unread' && d.isUnread) || (v === 'star' && d.isStarred)).map((d) => d.id);
      if (v === 'none') S.ui.g.selected = [];
      S.ui.menu = null; R.emit();
    },
    star: (b) => A.toggleStar(b.dataset.id),
    open: (b) => { S.ui.menu = null; A.openDoc(b.dataset.id); },
    'open-hl': (b) => { const h = A.hl(b.dataset.id); if (h) A.openDoc(h.bookId, { hlId: h.id }); },
    archive: (b) => { A.archive(b.dataset.id); if (S.open.docId === b.dataset.id && mode() === 'gmail') A.closeDoc(); },
    delete: (b) => confirmDelete([b.dataset.id]),
    unread: (b) => { const d = A.doc(b.dataset.id); A.setUnread(d.id, !d.isUnread); },
    refresh: () => { A.sortDocs(); R.emit(); U.toast('已重新整理'); },
    batch: (b) => {
      const ids = S.ui.g.selected.slice(), op = b.dataset.op;
      if (op === 'delete') return confirmDelete(ids).then(() => { S.ui.g.selected = []; R.emit(); });
      if (op === 'archive') A.archiveMany(ids);
      else { ids.forEach((id) => A.updateDoc(id, { isUnread: false }, true)); U.toast('已將 ' + ids.length + ' 封郵件標示為已讀'); }
      S.ui.g.selected = [];
      R.emit();
    },
    page: (b) => { S.ui.g.page = Math.max(0, S.ui.g.page + +b.dataset.dir); R.emit(); },
    tab: (b) => { S.ui.g.tab = b.dataset.tab; S.ui.g.page = 0; R.emit(); },
    'clear-filter': () => { S.ui.search = ''; S.ui.g.tagFilter = []; S.ui.g.filters = { format: '', len: '', status: '' }; if (S.ui.g.nav === 'all') S.ui.g.nav = 'inbox'; S.ui.menu = null; R.emit(); },
    flt: (b) => { S.ui.g.filters[b.dataset.k] = b.dataset.v; S.ui.g.page = 0; R.emit(); },
    'flt-tag': (b) => { const id = b.dataset.id, tf = S.ui.g.tagFilter; S.ui.g.tagFilter = tf.includes(id) ? tf.filter((x) => x !== id) : tf.concat(id); if (S.ui.g.tagFilter.length) S.ui.g.nav = 'all'; R.emit(); },
    'copy-quote': (b) => { const h = A.hl(b.dataset.id), d = A.doc(h.bookId); U.copy('> ' + h.quotedText + '\n> — ' + d.author + '《' + d.title + '》' + (h.chapterTitle ? '，' + h.chapterTitle : ''), '已複製引用'); },
    'del-hl': async (b) => { if (await U.confirm('刪除這段劃線？', '刪除')) A.deleteHighlight(b.dataset.id); },
    'close-doc': () => A.closeDoc(),
    'rd-prev': () => R.reader.prev(),
    'rd-next': () => R.reader.next(),
    'book-search': () => { S.ui.g.bookSearch = S.ui.g.bookSearch ? null : { q: '', results: null }; R.emit(); setTimeout(() => { const n = document.getElementById('g-bsq'); n && n.focus(); }, 20); },
    'bs-go': (b) => { const bs = S.ui.g.bookSearch, r = bs.results[+b.dataset.i]; R.reader.goToText(r.spine, bs.q, r.nth); },
    tier: (b) => A.setPref('fontSizeTier', b.dataset.tier),
    paper: (b) => A.setPref('paperSurface', b.dataset.paper),
    font: (b) => A.setPref('readingFont', b.dataset.font),
    flow: (b) => A.setPref('readingFlow', b.dataset.flow),
    drawer: (b) => { S.ui.menu = null; S.ui.g.drawer = S.ui.g.drawer === b.dataset.k ? null : b.dataset.k; R.emit(); },
    'toc-go': (b) => { R.reader.go(+b.dataset.spine, b.dataset.frag); if (mode() === 'threads') { S.ui.t.tocOpen = false; R.emit(); } },
    'jump-hl': (b) => {
      const h = A.hl(b.dataset.id); if (!h) return;
      if (S.open.docId === h.bookId && R.reader.doc) { if (h.spine !== R.reader.spine) R.reader.renderSpine(h.spine).then(() => R.reader.scrollToHighlight(h.id)); else R.reader.scrollToHighlight(h.id); }
      else A.openDoc(h.bookId, { hlId: h.id });
    },
    'gn-toggle': (b) => { const ex = S.ui.g.expanded || (S.ui.g.expanded = {}); const el = b.closest('.gn'); ex[b.dataset.id] = el ? el.classList.contains('gn-c') : true; R.emit(); },
    resonate: (b) => A.toggleResonate(b.dataset.id),
    'g-reply-to': (b) => { S.ui.g.replyParent = b.dataset.id || null; S.ui.g.replyOpen = !!b.dataset.id || S.ui.g.replyOpen; R.emit(); setTimeout(() => { const t = document.getElementById('g-reply'); t && t.focus(); }, 30); },
    'del-note': async (b) => { const kids = A.children(b.dataset.id).length; if (await U.confirm(kids ? '刪除這則筆記與底下 ' + kids + ' 則延伸反思？' : '刪除這則筆記？', '刪除')) A.deleteNote(b.dataset.id); },
    'reply-open': () => { S.ui.g.replyOpen = true; R.emit(); setTimeout(() => { const t = document.getElementById('g-reply'); t && t.focus(); }, 30); },
    'send-reply': () => {
      const id = S.open.docId, text = (S.drafts.reply[id] || '').trim();
      if (!text) { U.toast('筆記內容是空的'); return; }
      A.addNote({ bookId: id, parentNoteId: S.ui.g.replyParent || null, highlightId: S.drafts.pendingQuote[id] || undefined, contentMarkdown: text });
      if (S.ui.g.replyParent) (S.ui.g.expanded || (S.ui.g.expanded = {}))[S.ui.g.replyParent] = true;
      delete S.drafts.reply[id]; delete S.drafts.pendingQuote[id];
      S.ui.g.replyOpen = false; S.ui.g.replyParent = null; S.ui.g.replyPreview = false;
      A.saveDrafts(); R.emit(); U.toast('已加入讀書筆記串');
    },
    'reply-preview': () => { S.ui.g.replyPreview = !S.ui.g.replyPreview; R.emit(); },
    'discard-reply': () => { const id = S.open.docId; delete S.drafts.reply[id]; delete S.drafts.pendingQuote[id]; S.ui.g.replyOpen = false; S.ui.g.replyParent = null; S.ui.g.replyPreview = false; A.saveDrafts(); R.emit(); },
    'clear-pq': () => { delete S.drafts.pendingQuote[S.open.docId]; A.saveDrafts(); R.emit(); },
    'export-doc': (b) => U.copy(A.exportDocMd(b.dataset.id), '已複製 Markdown'),
    'pomo-mode': (b) => { S.pomo = { mode: b.dataset.m, remaining: b.dataset.m === 'focus' ? 1500 : 300, running: false, rounds: S.pomo.rounds }; R.emit(); },
    'pomo-toggle': () => { S.pomo.running = !S.pomo.running; R.emit(); },
    'pomo-reset': () => { S.pomo.running = false; S.pomo.remaining = S.pomo.mode === 'focus' ? 1500 : 300; R.emit(); },
    'del-gloss': (b) => A.delGloss(b.dataset.id),
    'add-gloss': () => { const t = document.getElementById('g-gterm').value.trim(), d = document.getElementById('g-gdef').value.trim(); if (!t || !d) { U.toast('請填寫術語與定義'); return; } A.addGloss(t, d, S.open.docId); S.ui.g.glossQ = t; U.toast('已加入詞庫'); },
    'cp-min': () => { const c = S.ui.g.compose; c.min = !c.min; c.max = false; R.emit(); },
    'cp-max': () => { const c = S.ui.g.compose; c.max = !c.max; c.min = false; R.emit(); },
    'cp-close': () => ui.closeCompose(true),
    'cp-tab': (b) => { S.ui.g.compose.tab = b.dataset.tab; R.emit(); },
    'cp-tag': (b) => { const t = S.drafts.compose.tagIds, id = b.dataset.id; S.drafts.compose.tagIds = t.includes(id) ? t.filter((x) => x !== id) : t.concat(id); A.saveDrafts(); R.emit(); },
    'cp-unquote': () => { S.drafts.compose.quote = null; A.saveDrafts(); R.emit(); },
    'cp-send': () => ui.postCompose(),
    'cp-fm': () => {
      const dr = S.drafts.compose; const body = dr.blocks.join('\n\n');
      if (/^---\n/.test(body)) return;
      dr.blocks = ['---\ntitle: ' + (dr.title || '') + '\ntags: [' + dr.tagIds.map((t) => (A.tag(t) || {}).name).join(', ') + ']\ndate: ' + U.localDate() + '\n---\n' + body];
      A.saveDrafts(); R.emit();
    },
    'cp-discard': async () => {
      const dr = S.drafts.compose;
      if (!draftEmpty() && !(await U.confirm('捨棄這份草稿？', '捨棄'))) return;
      if (dr.docId) await A.deleteDoc(dr.docId);
      S.drafts.compose = blankDraft(); S.ui.g.compose = null; S.ui.t.modal = false; A.saveDrafts(); R.emit();
    },
    'url-import': () => U.toast('網頁正文擷取需桌面版：瀏覽器沙盒禁止跨站讀取網頁'),
    'md-wrap': (b) => mdWrap(b.dataset.target, b.dataset.a, b.dataset.b),
    wikilink: (b) => {
      const d = A.findByTitle(b.dataset.target);
      if (!d) { U.toast('找不到文獻：' + b.dataset.target); return; }
      if (mode() === 'threads' && d.isNote && d.status !== 'draft') { S.ui.t.view = 'feed'; S.ui.t.filterDoc = d.id; S.ui.t.readerOpen = false; R.emit(); return; }
      A.openDoc(d.id);
    },
    snz: (b) => { const ids = S.ui.menu.ids; A.snoozeMany(ids, b.dataset.t); S.ui.menu = null; S.ui.g.selected = []; if (ids.includes(S.open.docId) && mode() === 'gmail') A.closeDoc(); R.emit(); },
    'snz-custom': () => { const v = document.getElementById('snz-date').value; if (!v) { U.toast('請選擇日期'); return; } const [y, m, d] = v.split('-').map(Number); const iso = new Date(y, m - 1, d, 8).toISOString(); H.snz({ dataset: { t: iso } }); },
    tp: (b) => {
      const docs = S.ui.menu.ids.map(A.doc).filter(Boolean), id = b.dataset.id;
      const all = docs.every((d) => d.tagIds.includes(id));
      docs.forEach((d) => { if (all || !d.tagIds.includes(id)) A.toggleDocTag(d.id, id); });
    },
    'tp-new': () => { const v = document.getElementById('tp-new').value; const t = A.addTag(v); if (t) S.ui.menu.ids.forEach((id) => { if (!A.doc(id).tagIds.includes(t.id)) A.toggleDocTag(id, t.id); }); },
    'set-export': () => { S.ui.menu = null; R.emit(); U.copy(S.docs.filter((d) => d.status !== 'draft').map((d) => A.exportDocMd(d.id)).join('\n\n\n'), '已複製全部 Markdown'); },
    'set-shortcuts': () => { S.ui.menu = null; R.emit(); U.showText('鍵盤快捷鍵', 'Ctrl/Cmd + Shift + U　切換 Jmail / ThreadRead\nCtrl/Cmd + 1 / 2 / 3　字級 小 / 中 / 大（瀏覽器若攔截，改用 Alt + 1 / 2 / 3）\n/ 或 Ctrl/Cmd + K　　聚焦搜尋\nc　　　　　　　　　　新增筆記 / 匯入\ne　　　　　　　　　　封存當前文獻\ns　　　　　　　　　　切換核心星標\nEsc　　　　　　　　　返回列表 / 關閉抽屜\n← / →　　　　　　　　閱讀中上一頁 / 下一頁（到頭換章）\nCtrl/Cmd + Enter　　 傳送筆記'); },
    'set-reset': async () => { S.ui.menu = null; R.emit(); if (await U.confirm('清除所有書籍、劃線與筆記，並重新載入範例資料？此動作無法復原。', '重設')) A.resetAll(); },
    /* Threads */
    't-view': (b) => { S.ui.t.view = b.dataset.v; R.emit(); if (b.dataset.v === 'search') setTimeout(() => { const n = document.getElementById('t-sq'); n && n.focus(); }, 20); },
    't-compose': () => ui.openCompose('note', draftEmpty() || S.drafts.compose.replyTo ? {} : null),
    't-tab': (b) => { S.ui.t.tab = b.dataset.tab; R.emit(); },
    't-filter-tag': (b) => { S.ui.t.filterTag = S.ui.t.filterTag === b.dataset.id ? '' : b.dataset.id; S.ui.t.filterDoc = ''; R.emit(); },
    't-open': (b) => { S.ui.menu = null; A.openDoc(b.dataset.id, b.dataset.hl ? { hlId: b.dataset.hl } : b.dataset.spine != null ? { spine: +b.dataset.spine } : {}); },
    't-focus': (b) => { S.ui.t.view = 'feed'; S.ui.t.tab = 'stream'; S.ui.t.filterDoc = b.dataset.id; S.ui.t.filterTag = ''; const d = A.doc(b.dataset.id); if (d && d.isStarred && d.status !== 'inbox') S.ui.t.tab = 'pinned'; R.emit(); },
    't-reply': (b) => {
      const id = b.dataset.id;
      const replyTo = b.dataset.kind === 'root' ? { docId: id, noteId: null } : { docId: A.note(id).bookId, noteId: id };
      ui.openCompose('note', { replyTo });
    },
    't-repost': (b) => {
      const id = b.dataset.id;
      let quote;
      if (b.dataset.kind === 'root') { const d = A.doc(id); const h = A.docHls(id).slice(-1)[0]; quote = d.isNote && d.quote ? d.quote : { docId: id, hlId: h ? h.id : undefined }; }
      else { const n = A.note(id); quote = n.highlightId ? { docId: n.bookId, hlId: n.highlightId } : { docId: n.bookId, noteId: n.id }; }
      ui.openCompose('note', { quote });
    },
    /* 閱讀器段落互動 */
    'para-like': (b) => paraAct(b, 'like'),
    'para-repost': (b) => paraAct(b, 'repost'),
    'para-save': (b) => paraAct(b, 'save'),
    'para-reply': (b) => { const [docId] = b.dataset.pk.split('|'); ui.openCompose('note', { replyTo: { docId, noteId: null, paraKey: b.dataset.pk, paraText: R.reader.paraText(b.dataset.pk).slice(0, 140) } }); },
    'para-share': (b) => { const d = A.doc(b.dataset.pk.split('|')[0]); const tx = R.reader.paraText(b.dataset.pk); if (d && tx) R.share.open({ text: tx, author: d.author, title: d.title.split('（')[0], chapter: R.reader.chapterTitle() }); },
    't-export': (b) => { const id = b.dataset.id; const md = b.dataset.kind === 'root' ? A.exportThreadMd(null, id) : A.exportThreadMd(id, A.note(id).bookId); U.copy(md, '已複製 Markdown'); },
    't-expand': (b) => { const e = S.ui.t.expanded, id = b.dataset.id; S.ui.t.expanded = e.includes(id) ? e.filter((x) => x !== id) : e.concat(id); R.emit(); },
    't-toc': () => { S.ui.t.tocOpen = !S.ui.t.tocOpen; R.emit(); },
    't-modal-back': (b, e) => { if (e.target === b) ui.closeCompose(true); },
    't-modal-cancel': () => ui.closeCompose(true),
    't-add-block': () => { S.drafts.compose.blocks.push(''); R.emit(); setTimeout(() => { const n = document.getElementById('tb-' + (S.drafts.compose.blocks.length - 1)); n && n.focus(); }, 20); },
    't-rm-block': (b) => { S.drafts.compose.blocks.splice(+b.dataset.i, 1); A.saveDrafts(); R.emit(); },
    't-post': () => ui.postCompose(),
    'tm-open': () => { const id = S.ui.menu.id; S.ui.menu = null; A.openDoc(id); },
    'tm-copy': () => { const d = A.doc(S.ui.menu.id); const h = A.docHls(d.id).slice(-1)[0]; S.ui.menu = null; R.emit(); U.copy((h ? '> ' + h.quotedText + '\n' : '') + '> — ' + d.author + '《' + d.title + '》', '已複製引用'); },
    'tm-archive': () => { const id = S.ui.menu.id; S.ui.menu = null; A.archive(id); },
    'tm-delete': () => { const id = S.ui.menu.id; S.ui.menu = null; R.emit(); confirmDelete([id]); },
    'tf-tag': (b) => { S.ui.t.filterTag = S.ui.t.filterTag === b.dataset.id ? '' : b.dataset.id; S.ui.t.filterDoc = ''; S.ui.menu = null; R.emit(); },
    'tf-doc': (b) => { S.ui.t.filterDoc = S.ui.t.filterDoc === b.dataset.id ? '' : b.dataset.id; S.ui.t.filterTag = ''; S.ui.menu = null; R.emit(); },
    'tf-clear': () => { S.ui.t.filterDoc = ''; S.ui.t.filterTag = ''; S.ui.menu = null; R.emit(); },
    qp: (b) => { const h = A.docHls(b.dataset.id).slice(-1)[0]; S.drafts.compose.quote = { docId: b.dataset.id, hlId: h ? h.id : undefined }; S.ui.menu = null; A.saveDrafts(); R.emit(); },
  };

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (S.ui.menu && !e.target.closest('.menu') && !(b && b.dataset.act === 'menu')) { S.ui.menu = null; R.emit(); if (!b) return; }
    if (!b || b.disabled) return;
    const fn = H[b.dataset.act];
    if (!fn) return;
    if (b.tagName === 'A') e.preventDefault();
    fn(b, e);
  });

  /* ---------- 輸入事件 ---------- */
  document.addEventListener('input', (e) => {
    const n = e.target, k = n.dataset && n.dataset.input;
    if (n.matches && n.matches('[data-wiki]')) wikiCheck(n);
    if (!k) return;
    const v = n.value;
    if (k === 'search') { S.ui.search = v; S.ui.g.page = 0; S.ui.g.selected = []; if (S.ui.g.view === 'reader' && v) A.closeDoc(); R.emit(); }
    else if (k === 'bsq') { S.ui.g.bookSearch.q = v; }
    else if (k === 'gloss') { S.ui.g.glossQ = v; R.emit(); }
    else if (k === 'c-title') { S.drafts.compose.title = v; A.saveDrafts(); }
    else if (k === 'c-body') { S.drafts.compose.blocks = [v]; A.saveDrafts(); }
    else if (k === 'reply') { S.drafts.reply[S.open.docId] = v; A.saveDrafts(); }
    else if (k === 'tblock') {
      S.drafts.compose.blocks[+n.dataset.i] = v; autosize(n); A.saveDrafts();
      const p = document.querySelector('[data-act="t-post"]'); if (p) p.disabled = !(S.drafts.compose.blocks.some((x) => x.trim()) || S.drafts.compose.quote);
    } else if (k === 'tsearch') { S.ui.t.searchQ = v; R.emit(); }
  });

  /* ---------- [[ 雙向連結自動補全 ---------- */
  const wk = document.createElement('div');
  wk.className = 'wiki-pop'; wk.hidden = true;
  document.body.appendChild(wk);
  let wkTa = null, wkItems = [], wkIdx = 0;
  function wikiCheck(ta) {
    const before = ta.value.slice(0, ta.selectionStart);
    const m = before.match(/\[\[([^\]\n]*)$/);
    if (!m) { wk.hidden = true; wkTa = null; return; }
    const q = m[1].toLowerCase();
    wkItems = S.docs.filter((d) => d.status !== 'draft' && (d.title + ' ' + d.author).toLowerCase().includes(q)).slice(0, 7);
    if (!wkItems.length) { wk.hidden = true; wkTa = null; return; }
    wkTa = ta; wkIdx = 0;
    drawWiki();
    const r = ta.getBoundingClientRect();
    wk.hidden = false;
    const h = wk.offsetHeight;
    wk.style.left = Math.min(r.left, innerWidth - 340) + 'px';
    wk.style.top = (r.bottom + h + 8 > innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px';
  }
  function drawWiki() {
    wk.innerHTML = '<div class="wk-h">連結到文獻</div>' + wkItems.map((d, i) => '<button class="wk-i' + (i === wkIdx ? ' on' : '') + '" data-i="' + i + '"><b>' + esc(d.title) + '</b><small>' + esc(d.author) + ' · ' + d.format.toUpperCase() + '</small></button>').join('');
  }
  function wikiPick(i) {
    const d = wkItems[i], ta = wkTa; if (!d || !ta) return;
    const pos = ta.selectionStart, v = ta.value;
    const start = v.slice(0, pos).lastIndexOf('[[');
    const label = d.title.split(/[：:]/)[0].split(' — ')[0].trim();
    const after = v.slice(pos).startsWith(']]') ? v.slice(pos + 2) : v.slice(pos);
    ta.value = v.slice(0, start) + '[[' + label + ']]' + after;
    const c = start + label.length + 4;
    ta.setSelectionRange(c, c); ta.focus();
    wk.hidden = true; wkTa = null;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  }
  wk.addEventListener('mousedown', (e) => { e.preventDefault(); const b = e.target.closest('[data-i]'); if (b) wikiPick(+b.dataset.i); });

  /* ---------- 鍵盤 ---------- */
  const typing = (n) => n && (n.tagName === 'INPUT' || n.tagName === 'TEXTAREA' || n.isContentEditable);
  document.addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey;
    if (!wk.hidden && wkTa === e.target) {
      if (e.key === 'ArrowDown') { wkIdx = (wkIdx + 1) % wkItems.length; drawWiki(); e.preventDefault(); return; }
      if (e.key === 'ArrowUp') { wkIdx = (wkIdx + wkItems.length - 1) % wkItems.length; drawWiki(); e.preventDefault(); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { wikiPick(wkIdx); e.preventDefault(); return; }
      if (e.key === 'Escape') { wk.hidden = true; e.preventDefault(); return; }
    }
    if (mod && e.shiftKey && (e.key === 'U' || e.key === 'u')) { e.preventDefault(); A.setMode(mode() === 'gmail' ? 'threads' : 'gmail'); return; }
    if ((mod || e.altKey) && !e.shiftKey && ['1', '2', '3'].includes(e.key)) { e.preventDefault(); A.setPref('fontSizeTier', ({ 1: 'sm', 2: 'md', 3: 'lg' })[e.key]); U.toast('字級：' + ({ 1: '小（15px）', 2: '中（18px）', 3: '大（22px）' })[e.key]); return; }
    if (mod && e.key === 'Enter' && typing(e.target)) {
      const id = e.target.id;
      if (id === 'g-reply') H['send-reply']();
      else if (id === 'c-body' || id === 'c-title') ui.postCompose();
      else if (/^tb-/.test(id)) ui.postCompose();
      e.preventDefault(); return;
    }
    if (e.key === 'Escape') {
      if (document.querySelector('.dlg-back,.lightbox,.anno-pop')) return;
      if (S.ui.menu) { S.ui.menu = null; R.emit(); return; }
      if (S.ui.g.navOpen) { S.ui.g.navOpen = false; R.emit(); return; }
      if (!R.reader.el.isConnected || document.querySelector('.sel-pop:not([hidden])')) R.reader.hidePop();
      if (mode() === 'threads' && S.ui.t.modal) { ui.closeCompose(true); return; }
      if (mode() === 'threads' && S.ui.t.tocOpen) { S.ui.t.tocOpen = false; R.emit(); return; }
      if (typing(e.target)) { e.target.blur(); return; }
      if (mode() === 'gmail' && S.ui.g.bookSearch) { S.ui.g.bookSearch = null; R.emit(); return; }
      if (mode() === 'gmail' && S.ui.g.drawer) { S.ui.g.drawer = null; R.emit(); return; }
      if (S.open.docId) { A.closeDoc(); return; }
      return;
    }
    if (e.target.id === 'g-newtag' && e.key === 'Enter') { A.addTag(e.target.value); S.ui.g.addingTag = false; R.emit(); return; }
    if (e.target.id === 'g-bsq' && e.key === 'Enter') {
      const bs = S.ui.g.bookSearch; bs.busy = true; R.emit();
      R.reader.search(bs.q).then((r) => { bs.busy = false; bs.results = r; R.emit(); });
      return;
    }
    if (e.target.id === 'tp-new' && e.key === 'Enter') { H['tp-new'](); return; }
    if (typing(e.target)) return;
    if (mod && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); focusSearch(); return; }
    if (mod || e.altKey) return;
    if (e.key === '/') { e.preventDefault(); focusSearch(); return; }
    if (e.key === 'c') { e.preventDefault(); ui.openCompose(mode() === 'gmail' ? 'note' : 'note'); return; }
    const reading = S.open.docId && (mode() === 'gmail' ? S.ui.g.view === 'reader' : S.ui.t.readerOpen);
    if (e.key === 'e') { const ids = reading ? [S.open.docId] : S.ui.g.selected; if (ids.length) A.archiveMany(ids); if (reading && mode() === 'gmail') A.closeDoc(); S.ui.g.selected = []; return; }
    if (e.key === 's' && reading) { A.toggleStar(S.open.docId); return; }
    if (reading && (e.key === 'ArrowRight' || e.key === 'PageDown' || (e.key === ' ' && S.prefs.readingFlow === 'paginated'))) { e.preventDefault(); R.reader.page(1); return; }
    if (reading && (e.key === 'ArrowLeft' || e.key === 'PageUp')) { e.preventDefault(); R.reader.page(-1); return; }
  });
  function focusSearch() {
    if (mode() === 'gmail') { const n = document.getElementById('g-search'); if (n) { n.focus(); n.select(); } }
    else { S.ui.t.readerOpen = false; S.ui.t.view = 'search'; R.emit(); setTimeout(() => { const n = document.getElementById('t-sq'); n && n.focus(); }, 20); }
  }

  /* ---------- 拖放匯入 ---------- */
  const dropHint = document.createElement('div');
  dropHint.className = 'drop-hint'; dropHint.hidden = true;
  dropHint.innerHTML = '<div>' + ic('upload', 40) + '<b>放開以匯入 .epub / .pdf / .md</b></div>';
  document.body.appendChild(dropHint);
  let dragDepth = 0;
  window.addEventListener('dragenter', (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { dragDepth++; dropHint.hidden = false; } });
  window.addEventListener('dragleave', () => { dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) dropHint.hidden = true; });
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => {
    e.preventDefault(); dragDepth = 0; dropHint.hidden = true;
    if (!e.dataTransfer) return;
    const files = [...e.dataTransfer.files];
    const dirs = R.vault.filesFromDrop(e.dataTransfer);
    dirs.then((vf) => { if (vf) importVault(vf); else if (files.length) importAndAttach(files); });
  });

  /* ---------- 番茄鐘 ---------- */
  setInterval(() => {
    const p = S.pomo;
    if (!p.running) return;
    p.remaining--;
    if (p.remaining <= 0) {
      if (p.mode === 'focus') { p.rounds++; S.pomo = { mode: 'break', remaining: 300, running: true, rounds: p.rounds }; U.toast('專注 25 分鐘完成，休息 5 分鐘'); }
      else { S.pomo = { mode: 'focus', remaining: 1500, running: false, rounds: p.rounds }; U.toast('休息結束，準備下一輪專注'); }
      R.emit(); return;
    }
    const t = document.querySelector('[data-pomo-time]');
    if (t) {
      t.textContent = String(Math.floor(p.remaining / 60)).padStart(2, '0') + ':' + String(p.remaining % 60).padStart(2, '0');
      const fg = document.querySelector('.pomo-ring .fg'), total = p.mode === 'focus' ? 1500 : 300, c = 2 * Math.PI * 64;
      if (fg) fg.setAttribute('stroke-dashoffset', c * (p.remaining / total));
    }
  }, 1000);

  /* ---------- 視窗調整：依 CFI 重新錨定 ---------- */
  window.addEventListener('resize', U.debounce(() => { R.reader.reanchor(); if (S.ui.menu) { S.ui.menu = null; R.emit(); } }, 200));
  window.addEventListener('beforeunload', () => { R.reader.flushProgress(); R.db.put('kv', { key: 'drafts', value: S.drafts }); });

  /* ---------- 啟動 ---------- */
  (async () => {
    try {
      await A.load();
    } catch (e) {
      console.error(e);
      root.innerHTML = '<div class="boot">書庫載入失敗：' + esc(e.message) + '</div>';
      return;
    }
    document.documentElement.setAttribute('data-ui-theme', S.prefs.uiMode);
    document.documentElement.setAttribute('data-font-tier', S.prefs.fontSizeTier);
    R.reader.applyPaper(S.prefs.paperSurface);
    R.reader.applyFont(S.prefs.readingFont);
    R.reader.applyFlow(S.prefs.readingFlow);
    R.app.render();
    /* PWA：離線快取（沙盒環境不允許時自動略過）；以 PWA 開啟 .epub 檔時直接匯入 */
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) {}
    try { if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {}
    try {
      if ('launchQueue' in window) window.launchQueue.setConsumer(async (p) => {
        if (!p.files || !p.files.length) return;
        importAndAttach(await Promise.all(p.files.map((h) => h.getFile())));
      });
    } catch (e) {}
  })();
})();
