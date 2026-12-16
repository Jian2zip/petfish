/* 模式 A：Jmail（Inbox-Zero Reader，Gmail / Material Design 3 風格）四欄式殼層 */
(function () {
  const U = R.u, S = R.S, A = R.A, ic = R.ic, esc = U.esc;
  const G = (R.gmail = {});
  const PER_PAGE = 25;

  /* ---------- 共用小元件（Threads 亦使用） ---------- */
  const V = (R.v = {});
  V.tagChips = (ids, cls) => ids.map((id) => A.tag(id)).filter(Boolean).map((t) => '<span class="chip ' + (cls || '') + ' tc-' + t.color + '">' + esc(t.name) + '</span>').join('');
  V.fileChip = (d) => '<span class="filechip">' + ({ epub: 'EPUB', pdf: 'PDF', md: 'MD', web: 'WEB' })[d.format] + (d.pageCount && d.format !== 'md' ? ' ' + d.pageCount + 'p' : '') + (d.annotations ? ' · 評注' : '') + '</span>';
  V.tierSeg = (cls) => '<div class="seg ' + (cls || '') + '" role="group" aria-label="閱讀字級">' + [['sm', '小'], ['md', '中'], ['lg', '大']].map(([k, l]) => '<button class="' + (S.prefs.fontSizeTier === k ? 'on' : '') + '" data-act="tier" data-tier="' + k + '" title="' + ({ sm: '小（15px）Ctrl+1', md: '中（18px）Ctrl+2', lg: '大（22px）Ctrl+3' })[k] + '">' + l + '</button>').join('') + '</div>';
  V.paperSeg = () => '<div class="paper-opts">' + [['pure-white', '純白紙面'], ['warm-sepia', '暖紙米黃'], ['soft-gray', '柔灰低眩光']].map(([k, l]) => '<button class="paper-sw ' + (S.prefs.paperSurface === k ? 'on' : '') + '" data-act="paper" data-paper="' + k + '"><i data-paper="' + k + '"></i>' + l + '</button>').join('') + '</div>';
  V.flowSeg = () => '<div class="seg wide">' + [['scrolled', '連續捲動'], ['paginated', '分頁翻頁']].map(([k, l]) => '<button class="' + (S.prefs.readingFlow === k ? 'on' : '') + '" data-act="flow" data-flow="' + k + '">' + l + '</button>').join('') + '</div>';
  V.mdToolbar = (target) => '<div class="md-tb">' + [['bold', '**', '**', '粗體'], ['italic', '*', '*', '斜體'], ['quote', '> ', '', '引用'], ['list', '- ', '', '清單'], ['link', '[[', ']]', '雙向連結']].map(([i, a, b, t]) => '<button type="button" data-act="md-wrap" data-target="' + target + '" data-a="' + esc(a) + '" data-b="' + esc(b) + '" title="' + t + '">' + ic(i, 16) + '</button>').join('') + '</div>';
  V.quoteBlock = (h, removable) => {
    if (!h) return '';
    const d = A.doc(h.bookId);
    return '<div class="q-prev"><div class="q-prev-src">' + ic('quote', 14) + esc(d ? d.title : '') + (h.chapterTitle ? ' · ' + esc(h.chapterTitle) : '') + '</div><div class="q-prev-txt">' + esc(h.quotedText) + '</div>' + (removable ? '<button class="q-x" data-act="' + removable + '" title="移除引用">' + ic('x', 14) + '</button>' : '') + '</div>';
  };

  /* ---------- 篩選 ---------- */
  const g = () => S.ui.g;
  G.navDocs = () => {
    const ui = g();
    let list = S.docs;
    const q = S.ui.search.trim().toLowerCase();
    if (q) {
      list = list.filter((d) => {
        if ((d.title + ' ' + d.author + ' ' + (d.source || '') + ' ' + (d.excerptSummary || '') + ' ' + (d.noteBody || '')).toLowerCase().includes(q)) return true;
        if (A.docHls(d.id).some((h) => h.quotedText.toLowerCase().includes(q))) return true;
        if (A.docNotes(d.id).some((n) => n.contentMarkdown.toLowerCase().includes(q))) return true;
        if (d.chapters && A.plainOf(d).includes(q)) return true;
        if (d.keywords && d.keywords.some((k) => k.toLowerCase().includes(q))) return true;
        return false;
      });
    } else {
      const nav = ui.nav;
      list = list.filter((d) => nav === 'inbox' ? d.status === 'inbox' : nav === 'starred' ? d.isStarred && d.status !== 'draft' : nav === 'snoozed' ? d.status === 'snoozed' : nav === 'archived' ? d.status === 'archived' : nav === 'drafts' ? d.status === 'draft' : d.status !== 'draft');
    }
    if (ui.tagFilter.length) list = list.filter((d) => ui.tagFilter.every((t) => d.tagIds.includes(t)));
    const f = ui.filters;
    if (f.format) list = list.filter((d) => d.format === f.format);
    if (f.status) list = list.filter((d) => (f.status === 'unread' ? d.isUnread : f.status === 'reading' ? d.progressPercent > 0 && d.progressPercent < 100 : f.status === 'done' ? d.progressPercent >= 100 || d.status === 'archived' : true));
    if (f.len) list = list.filter((d) => (f.len === 's' ? d.estimatedMinutes < 15 : f.len === 'm' ? d.estimatedMinutes >= 15 && d.estimatedMinutes <= 60 : d.estimatedMinutes > 60));
    return list;
  };
  G.tabDocs = (list) => {
    if (g().nav === 'drafts' && !S.ui.search) return list;
    return list.filter((d) => d.depthCategory === (g().tab === 'short' ? 'short' : 'deep'));
  };

  /* ---------- 主渲染 ---------- */
  G.render = () => {
    const ui = g();
    const reading = ui.view === 'reader' && S.open.docId;
    return '<div class="g-app' + (reading ? ' is-reading' : '') + '">' + top() +
      '<div class="g-body' + (S.prefs.sidebarCollapsed ? ' collapsed' : '') + (ui.navOpen ? ' nav-open' : '') + (ui.drawer ? ' dw-open' : '') + '">' +
      '<div class="g-scrim" data-act="scrim"></div>' + nav() +
      '<main class="g-card">' + (reading ? readerView() : listView()) + '</main>' +
      '<aside class="g-drawer' + (ui.drawer ? ' open' : '') + '" aria-label="輔助工具">' + (ui.drawer ? drawer() : '') + '</aside>' +
      rail() + '</div>' +
      (!reading && !ui.compose ? '<button class="g-fab" data-act="compose" data-tab="note" title="匯入 / 新增筆記">' + ic('pencil', 22) + '<span>撰寫</span></button>' : '') +
      compose() + '</div>';
  };

  G.acctBtn = () => { const p = A.profile(); return '<button class="g-acct" style="background:' + U.avColor(p.name) + '" data-act="menu" data-menu="account" title="帳戶：' + esc(p.name) + '">' + esc(U.monogram(p.name)) + '</button>'; };
  V.av = (name, cls, cover) => cover ? '<span class="av img ' + (cls || '') + '"><img src="' + esc(cover) + '" alt=""></span>' : '<span class="av ' + (cls || '') + '" style="background:' + U.avColor(name) + '">' + esc(U.monogram(name)) + '</span>';
  G.threadCount = (d) => ((d.chapters && d.chapters.length) || (d.toc && new Set(d.toc.map((t) => t.spine)).size) || 1) + A.docNotes(d.id).length;
  function top() {
    return '<header class="g-top">' +
      '<div class="g-brand"><button class="icon-btn" data-act="g-collapse" title="收合主導航">' + ic('menu', 22) + '</button>' +
      '<div class="g-logo" title="Jmail（Inbox-Zero Reader）">' + U.jmailLogo(34) + '<span class="jm-word">Jmail</span></div></div>' +
      '<div class="g-search">' + ic('search', 20) + '<input id="g-search" type="search" data-input="search" placeholder="搜尋郵件" title="搜尋書名、作者、EPUB 內文與劃線金句" value="' + esc(S.ui.search) + '" autocomplete="off">' +
      (S.ui.search ? '<button class="icon-btn sm" data-act="clear-search" title="清除">' + ic('x', 18) + '</button>' : '') +
      '<button class="icon-btn sm" data-act="menu" data-menu="filter" title="進階篩選">' + ic('sliders', 20) + '</button></div>' +
      '<div class="g-actions">' +
      '<button class="g-mode-pill" data-act="mode" data-mode="threads" title="切換至 ThreadRead（Ctrl+Shift+U）">' + ic('swap', 18) + '<span>ThreadRead</span></button>' +
      '<button class="icon-btn" data-act="pick-file" title="匯入 EPUB">' + ic('upload', 20) + '</button>' +
      '<button class="icon-btn" data-act="menu" data-menu="prefs" title="閱讀偏好（字級與護眼底色）">' + ic('type', 20) + '</button>' +
      '<button class="icon-btn" data-act="menu" data-menu="settings" title="軟體設定">' + ic('settings', 20) + '</button>' +
      G.acctBtn() + '</div></header>';
  }

  function nav() {
    const c = A.counts(), ui = g();
    const item = (k, icon, label, n) => '<button class="g-nav-item' + (ui.nav === k && !S.ui.search && !ui.tagFilter.length ? ' on' : '') + '" data-act="nav" data-nav="' + k + '" title="' + label + '">' + ic(icon, 20) + '<span class="lbl">' + label + '</span>' + (n ? '<span class="cnt">' + n + '</span>' : '') + '</button>';
    return '<nav class="g-nav">' +
      '<button class="g-cta" data-act="compose" data-tab="note" title="匯入 / 新增筆記（c）">' + ic('pencil', 22) + '<span class="lbl">匯入 / 新增筆記</span></button>' +
      '<div class="g-nav-list">' +
      item('inbox', 'inbox', '待讀清單', c.inbox) + item('starred', 'star', '核心文獻', c.starred) + item('snoozed', 'clock', '間隔複習', c.snoozed) +
      item('archived', 'archive', '已讀歸檔', c.archived) + item('drafts', 'draft', '草稿筆記', c.drafts) +
      '</div><div class="g-tags-h"><span class="lbl">標籤</span><button class="icon-btn sm" data-act="add-tag" title="新增標籤">' + ic('plus', 18) + '</button></div>' +
      '<div class="g-tags">' + S.tags.map((t) => '<button class="g-nav-item tag' + (ui.tagFilter.includes(t.id) ? ' on' : '') + '" data-act="tag-filter" data-id="' + t.id + '" title="' + esc(t.name) + '（按住 Ctrl/Cmd 可多選交集）"><i class="dot tc-' + t.color + '"></i><span class="lbl">' + esc(t.name) + '</span><span class="cnt">' + S.docs.filter((d) => d.tagIds.includes(t.id) && d.status !== 'draft').length + '</span></button>').join('') + '</div>' +
      (ui.addingTag ? '<div class="g-tag-add"><input id="g-newtag" data-input="newtag" placeholder="標籤名稱，Enter 新增" autocomplete="off"></div>' : '') +
      '<div class="g-nav-extra"><button class="g-nav-item" data-act="pick-file">' + ic('upload', 20) + '<span class="lbl">匯入檔案</span></button>' +
      '<button class="g-nav-item" data-act="pick-vault">' + ic('layers', 20) + '<span class="lbl">匯入 Obsidian 資料夾</span></button>' +
      '<button class="g-nav-item" data-act="menu" data-menu="prefs">' + ic('type', 20) + '<span class="lbl">閱讀偏好</span></button>' +
      '<button class="g-nav-item" data-act="menu" data-menu="settings">' + ic('settings', 20) + '<span class="lbl">設定</span></button></div>' +
      '<div class="g-nav-foot lbl">' + (R.db.persistent ? '資料保存在此瀏覽器（IndexedDB）' : '目前無法使用瀏覽器儲存，關閉後資料不會保留') + '</div>' +
      '</nav>';
  }

  /* ---------- 視圖 A：書目列表 ---------- */
  function listView() {
    const ui = g();
    const all = G.navDocs();
    const quotes = ui.tab === 'quotes' && !(ui.nav === 'drafts' && !S.ui.search);
    let body, total;
    if (quotes) {
      const ids = new Set(all.map((d) => d.id));
      const q = S.ui.search.trim().toLowerCase();
      const hls = S.highlights.filter((h) => ids.has(h.bookId) && (!q || h.quotedText.toLowerCase().includes(q) || A.doc(h.bookId).title.toLowerCase().includes(q))).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      total = hls.length;
      const page = hls.slice(ui.page * PER_PAGE, (ui.page + 1) * PER_PAGE);
      body = page.length ? page.map(quoteRow).join('') : empty('還沒有劃線金句', '在沉浸閱讀中反白任何文字，即可用螢光筆劃線並彙整到這裡。');
    } else {
      const list = G.tabDocs(all);
      total = list.length;
      if (ui.page * PER_PAGE >= total && ui.page > 0) ui.page = 0;
      const page = list.slice(ui.page * PER_PAGE, (ui.page + 1) * PER_PAGE);
      body = page.length ? page.map(row).join('') : empty(ui.nav === 'inbox' && !S.ui.search ? '待讀清單已歸零' : '這裡沒有文獻', ui.nav === 'inbox' && !S.ui.search ? '所有文獻都已處理完畢。拖放 .epub 檔到視窗即可加入新書。' : '試試其他分頁、標籤或清除篩選條件。');
    }
    const sel = ui.selected.filter((id) => A.doc(id));
    const pageIds = quotes ? [] : G.tabDocs(all).slice(ui.page * PER_PAGE, (ui.page + 1) * PER_PAGE).map((d) => d.id);
    const allSel = pageIds.length && pageIds.every((id) => sel.includes(id));
    const from = total ? ui.page * PER_PAGE + 1 : 0, to = Math.min(total, (ui.page + 1) * PER_PAGE);
    const heading = S.ui.search ? '搜尋「' + esc(S.ui.search) + '」' : ui.tagFilter.length ? '標籤：' + ui.tagFilter.map((t) => esc((A.tag(t) || {}).name)).join(' ∩ ') : '';
    return '<div class="g-list">' +
      '<div class="g-bar">' +
      '<div class="g-bar-l">' +
      (quotes ? '' : '<div class="g-selall"><button class="cb' + (allSel ? ' on' : sel.length ? ' some' : '') + '" data-act="sel-all" title="全選">' + ic(allSel ? 'check' : 'minus', 14) + '</button><button class="icon-btn xs" data-act="menu" data-menu="selmenu" title="選取">' + ic('down', 16) + '</button></div>') +
      '<button class="icon-btn" data-act="refresh" title="重新整理">' + ic('refresh', 18) + '</button>' +
      (sel.length ? '<span class="g-bar-sep"></span><span class="g-selcount">已選 ' + sel.length + ' 項</span>' +
        '<button class="icon-btn" data-act="batch" data-op="archive" title="批次封存">' + ic('archive', 18) + '</button>' +
        '<button class="icon-btn" data-act="menu" data-menu="tagpick" data-ids="' + sel.join(',') + '" title="批次加標籤">' + ic('tag', 18) + '</button>' +
        '<button class="icon-btn" data-act="menu" data-menu="snooze" data-ids="' + sel.join(',') + '" title="批次延後複習">' + ic('snooze', 18) + '</button>' +
        '<button class="icon-btn" data-act="batch" data-op="read" title="標為已讀">' + ic('mailopen', 18) + '</button>' +
        '<button class="icon-btn" data-act="batch" data-op="delete" title="刪除">' + ic('trash', 18) + '</button>' : '') +
      (heading ? '<span class="g-heading">' + heading + '<button class="icon-btn xs" data-act="clear-filter" title="清除">' + ic('x', 14) + '</button></span>' : '') +
      '</div>' +
      '<div class="g-bar-r"><span class="g-pager">' + from + '–' + to + ' / ' + total + '</span>' +
      '<button class="icon-btn" data-act="page" data-dir="-1" ' + (ui.page ? '' : 'disabled') + ' title="上一頁">' + ic('left', 18) + '</button>' +
      '<button class="icon-btn" data-act="page" data-dir="1" ' + (to < total ? '' : 'disabled') + ' title="下一頁">' + ic('right', 18) + '</button></div>' +
      '</div>' +
      (ui.nav === 'drafts' && !S.ui.search ? '' : tabs(all)) +
      '<div class="g-rows" data-keep-scroll="g-rows">' + body + '</div></div>';
  }
  function tabs(all) {
    const ui = g();
    const n = (k) => k === 'quotes' ? S.highlights.filter((h) => all.some((d) => d.id === h.bookId)).length : all.filter((d) => d.depthCategory === k).length;
    const t = (k, icon, label, sub) => '<button class="g-tab' + (ui.tab === k ? ' on' : '') + '" data-act="tab" data-tab="' + k + '">' + ic(icon, 20) + '<span><b>' + label + '</b><small>' + sub + '</small></span><span class="g-tab-n">' + n(k) + '</span></button>';
    return '<div class="g-tabs" role="tablist">' + t('deep', 'book', '深度精讀', '論文 / EPUB 專書') + t('short', 'file', '短文快覽', '專欄 / 電子報') + t('quotes', 'quote', '金句摘錄', '高亮彙整') + '</div>';
  }
  function row(d) {
    const sel = g().selected.includes(d.id);
    const started = d.progressPercent > 0 && d.progressPercent < 100 && !d.isNote;
    const chap = d.lastSpine != null ? d.lastSpine + 1 : 1;
    const summary = d.status === 'draft' ? '草稿 · ' + U.fmtRel(d.updatedAt) + ' · ' + esc(d.excerptSummary) : started ? '第 ' + chap + ' 章 · ' + Math.round(d.progressPercent) + '%　' + esc(d.excerptSummary || '') : esc(d.excerptSummary || '');
    const snoozeNote = d.status === 'snoozed' && d.snoozeUntil ? '<span class="g-snz">' + ic('clock', 14) + U.fmtDate(d.snoozeUntil) + '</span>' : '';
    const notes = A.docNotes(d.id).length, cnt = G.threadCount(d);
    const who = esc(d.author) + (notes ? '<span class="g-me">, 我</span>' : '') + (cnt > 1 ? '<span class="g-cnt">' + cnt + '</span>' : '');
    return '<div class="g-sw" data-id="' + d.id + '"><div class="g-sw-bg">' + ic('archive', 22) + '<span>' + (d.status === 'archived' ? '移回待讀' : '封存') + '</span></div>' +
      '<div class="g-row' + (d.isUnread ? ' unread' : '') + (sel ? ' sel' : '') + '" data-act="open" data-id="' + d.id + '" tabindex="0">' +
      '<div class="g-c-ctrl"><button class="g-avatar' + (sel ? ' on' : '') + '" style="' + (sel || d.coverUrl ? '' : 'background:' + U.avColor(d.author)) + '" data-act="sel" data-id="' + d.id + '" title="選取">' + (sel ? ic('check', 18) : d.coverUrl ? '<img src="' + esc(d.coverUrl) + '" alt="">' : esc(U.monogram(d.author))) + '</button>' +
      '<button class="cb' + (sel ? ' on' : '') + '" data-act="sel" data-id="' + d.id + '" title="選取">' + (sel ? ic('check', 14) : '') + '</button>' +
      '<button class="star' + (d.isStarred ? ' on' : '') + '" data-act="star" data-id="' + d.id + '" title="' + (d.isStarred ? '取消核心文獻' : '設為必讀核心文獻') + '">' + ic('star', 18) + '</button></div>' +
      '<div class="g-c-author">' + (d.status === 'draft' ? '<span class="g-draft">草稿</span>' : who) + '</div>' +
      '<div class="g-c-main"><span class="g-main-txt">' + V.tagChips(d.tagIds) + '<span class="g-title">' + esc(d.title) + '</span><span class="g-dash"> - </span><span class="g-sum">' + summary + '</span></span>' + snoozeNote + V.fileChip(d) + '<span class="g-rt" title="預估閱讀時長">' + ic('clock', 13) + U.fmtMin(d.estimatedMinutes) + '</span></div>' +
      '<div class="g-c-meta"><span class="g-time" title="' + esc(U.fmtFullDate(d.updatedAt)) + '">' + U.fmtMailDate(d.updatedAt) + '</span>' +
      '<div class="g-hover">' +
      '<button class="icon-btn sm" data-act="archive" data-id="' + d.id + '" title="' + (d.status === 'archived' ? '移回待讀' : '封存（標為已讀完）') + '">' + ic('archive', 18) + '</button>' +
      '<button class="icon-btn sm" data-act="delete" data-id="' + d.id + '" title="刪除">' + ic('trash', 18) + '</button>' +
      '<button class="icon-btn sm" data-act="unread" data-id="' + d.id + '" title="' + (d.isUnread ? '標示為已讀' : '標示為未讀') + '">' + ic(d.isUnread ? 'mailopen' : 'mail', 18) + '</button>' +
      '<button class="icon-btn sm" data-act="menu" data-menu="snooze" data-ids="' + d.id + '" title="延後複習">' + ic('snooze', 18) + '</button>' +
      '</div></div></div></div>';
  }
  function quoteRow(h) {
    const d = A.doc(h.bookId);
    return '<div class="g-row q" data-act="open-hl" data-id="' + h.id + '" tabindex="0">' +
      '<div class="g-c-ctrl"><i class="qdot hl-' + h.color + '"></i></div>' +
      '<div class="g-c-author">' + esc(d.author) + '</div>' +
      '<div class="g-c-main"><span class="g-main-txt"><span class="g-quote">「' + esc(h.quotedText) + '」</span><span class="g-dash"> — </span><span class="g-sum">' + esc(d.title) + (h.chapterTitle ? ' · ' + esc(h.chapterTitle) : '') + '</span></span>' + (h.pageLabel ? '<span class="filechip">' + esc(h.pageLabel) + '</span>' : '') + '</div>' +
      '<div class="g-c-meta"><span class="g-time">' + U.fmtDate(h.createdAt) + '</span><div class="g-hover"><button class="icon-btn sm" data-act="copy-quote" data-id="' + h.id + '" title="複製引用">' + ic('copy', 18) + '</button><button class="icon-btn sm" data-act="del-hl" data-id="' + h.id + '" title="刪除劃線">' + ic('trash', 18) + '</button></div></div></div>';
  }
  const empty = (t, s) => '<div class="g-empty">' + ic('inbox', 56) + '<h3>' + t + '</h3><p>' + s + '</p></div>';

  /* ---------- 視圖 B：沉浸閱讀與筆記串 ---------- */
  function readerView() {
    const d = A.doc(S.open.docId);
    if (!d) return '';
    const src = R.reader.src, sp = R.reader.spine;
    const p = Math.round(R.reader.progress());
    const bs = g().bookSearch;
    return '<div class="g-reader">' +
      '<div class="g-rtb">' +
      '<div class="g-rtb-l">' +
      '<button class="icon-btn" data-act="close-doc" title="返回列表（Esc）">' + ic('back', 20) + '</button>' +
      '<button class="icon-btn" data-act="archive" data-id="' + d.id + '" title="封存（e）">' + ic('archive', 20) + '</button>' +
      '<button class="icon-btn" data-act="menu" data-menu="snooze" data-ids="' + d.id + '" title="延後複習">' + ic('snooze', 20) + '</button>' +
      '<button class="icon-btn" data-act="menu" data-menu="tagpick" data-ids="' + d.id + '" title="標籤管理">' + ic('tag', 20) + '</button>' +
      '<button class="icon-btn' + (d.isStarred ? ' star-on' : '') + '" data-act="star" data-id="' + d.id + '" title="核心星標（s）">' + ic('star', 20) + '</button>' +
      '<span class="g-bar-sep"></span>' +
      '<button class="icon-btn" data-act="rd-prev" ' + (sp > 0 ? '' : 'disabled') + ' title="上一章">' + ic('up', 20) + '</button>' +
      '<button class="icon-btn" data-act="rd-next" ' + (src && sp < src.spineCount - 1 ? '' : 'disabled') + ' title="下一章">' + ic('down', 20) + '</button>' +
      '<span class="g-chap">' + esc(src ? src.titleOf(sp) : '') + (src ? '<small>' + (sp + 1) + ' / ' + src.spineCount + '</small>' : '') + '</span>' +
      '</div><div class="g-rtb-r">' +
      '<button class="icon-btn' + (bs ? ' on' : '') + '" data-act="book-search" title="內文搜尋">' + ic('search', 20) + '</button>' +
      '<button class="icon-btn g-tools-btn" data-act="menu" data-menu="tools" title="目錄、連結、番茄鐘、詞典">' + ic('layers', 20) + '</button>' +
      V.tierSeg() +
      '<button class="icon-btn" data-act="menu" data-menu="prefs" title="字體 / 護眼底色">' + ic('type', 20) + '</button>' +
      '<span class="g-pct" data-rd-progress>' + p + '%</span>' +
      (S.prefs.readingFlow === 'paginated' ? '<span class="g-pg" data-rd-page>' + R.reader.pageInfo() + '</span>' : '') +
      '</div>' +
      '<div class="g-pbar"><i data-rd-bar style="width:' + p + '%"></i></div>' +
      '</div>' +
      (bs ? bookSearch(bs) : '') +
      '<div id="reader-host" class="reader-host"></div></div>';
  }
  function bookSearch(bs) {
    return '<div class="g-bsearch"><div class="g-bsearch-in">' + ic('search', 18) + '<input id="g-bsq" data-input="bsq" placeholder="在本書全文中搜尋…（Enter）" value="' + esc(bs.q) + '" autocomplete="off"><button class="icon-btn sm" data-act="book-search" title="關閉">' + ic('x', 16) + '</button></div>' +
      (bs.busy ? '<div class="g-bs-res"><p class="muted">搜尋中…</p></div>' : bs.results ? '<div class="g-bs-res">' + (bs.results.length ? '<p class="muted">' + bs.results.length + ' 筆結果</p>' + bs.results.map((r, i) => '<button class="g-bs-item" data-act="bs-go" data-i="' + i + '"><small>' + esc(r.title) + '</small><span>…' + esc(r.before) + '<mark>' + esc(r.hit) + '</mark>' + esc(r.after) + '…</span></button>').join('') : '<p class="muted">找不到「' + esc(bs.q) + '」</p>') + '</div>' : '') + '</div>';
  }

  /* ---------- 郵件串：每章＝一封信，下一章＝回信，圖片＝附件 ---------- */
  const chapMin = (d, i) => { const f = R.reader.info(i); return f ? Math.max(1, Math.round(f.min)) : null; };
  const sender = (d) => V.av(d.author, 'em-av', d.coverUrl);
  const subjOf = (src, i) => (i > 0 ? '回覆：' : '') + src.titleOf(i);
  function collapsedMsg(d, i) {
    const src = R.reader.src, info = R.reader.info(i), m = chapMin(d, i);
    return '<button class="em-msg em-col" data-act="em-go" data-spine="' + i + '">' + sender(d) +
      '<span class="em-col-from">' + esc(d.author) + '</span>' +
      '<span class="em-col-snip"><b>' + esc(subjOf(src, i)) + '</b>' + (info ? ' — ' + esc(info.text) : '') + '</span>' +
      '<span class="em-col-meta">' + (info && info.imgs ? ic('paperclip', 14) : '') + '第 ' + (i + 1) + ' 封' + (m ? ' · ' + m + ' 分' : '') + '</span></button>';
  }
  function olderPill(n, act) { return '<button class="em-more" data-act="' + act + '"><span>' + n + '</span>' + (act === 'em-older' ? ' 封較早的郵件' : ' 封後續回覆') + '</button>'; }
  G.readerBefore = (d) => {
    const src = R.reader.src; if (!src) return '';
    const i = R.reader.spine, n = src.spineCount, ui = g();
    const prev = [...Array(i).keys()];
    let prevHtml;
    if (prev.length > 3 && !ui.showOlder) prevHtml = collapsedMsg(d, 0) + olderPill(prev.length - 2, 'em-older') + collapsedMsg(d, i - 1);
    else prevHtml = prev.map((k) => collapsedMsg(d, k)).join('');
    const m = chapMin(d, i);
    return '<header class="em-subj"><h1>' + esc(d.title) + '</h1><div class="em-labels">' + V.tagChips(d.tagIds) +
      '<span class="em-lbl">' + ({ inbox: '收件匣', snoozed: '間隔複習', archived: '已歸檔', draft: '草稿' })[d.status] + '</span>' + (d.annotations ? '<span class="em-lbl ann">評注 ' + (d.annotations.floats + d.annotations.comments) + ' · 回覆 ' + d.annotations.replies + '</span>' : '') + V.fileChip(d) + (d.keywords || []).slice(0, 6).map((k) => '<span class="em-kw">#' + esc(k) + '</span>').join('') + '</div></header>' +
      '<div class="em-thread">' + prevHtml +
      '<div class="em-msg em-open"><div class="em-head">' + sender(d) +
      '<div class="em-from"><div><b>' + esc(d.author) + '</b>' + (d.source ? '<span class="em-addr">&lt;' + esc(d.source) + '&gt;</span>' : '') + '</div>' +
      '<button class="em-to" data-act="menu" data-menu="msgdetails" data-id="' + d.id + '">寄給 ' + esc(A.profile().name) + ' ' + ic('down', 14) + '</button></div>' +
      '<div class="em-hr"><span title="' + esc(U.fmtFullDate(d.createdAt)) + '">' + (i === 0 ? U.fmtMailDate(d.createdAt) + ' · ' : '') + '第 ' + (i + 1) + '/' + n + ' 封' + (m ? ' · 約 ' + m + ' 分鐘' : '') + '</span>' +
      '<button class="icon-btn sm' + (d.isStarred ? ' star-on' : '') + '" data-act="star" data-id="' + d.id + '" title="核心星標">' + ic('star', 18) + '</button>' +
      '<button class="icon-btn sm" data-act="reply-open" title="回覆（撰寫讀書筆記）">' + ic('reply', 18) + '</button>' +
      '<button class="icon-btn sm" data-act="menu" data-menu="msgmore" data-id="' + d.id + '" title="更多">' + ic('more', 18) + '</button></div></div></div></div>';
  };
  /* 「寄給 我 ▾」郵件詳細資料 */
  G.msgDetails = (d) => {
    const src = R.reader.src, i = R.reader.spine;
    const row = (k, v) => '<tr><th>' + k + '</th><td>' + v + '</td></tr>';
    return '<table class="md-details">' + row('寄件者', '<b>' + esc(d.author) + '</b>' + (d.source ? ' &lt;' + esc(d.source) + '&gt;' : '')) + row('收件者', esc(A.profile().name)) +
      row('日期', esc(U.fmtFullDate(d.createdAt))) + row('主旨', esc(src ? src.titleOf(i) : d.title)) + row('信件', '第 ' + (i + 1) + ' 封，共 ' + (src ? src.spineCount : 1) + ' 封') +
      row('格式', V.fileChip(d)) + row('閱讀進度', Math.round(R.reader.progress()) + '%') + '</table>';
  };
  /* 轉寄：把本封（本章）整理成可貼上的文字 */
  G.forwardText = (d) => {
    const src = R.reader.src, i = R.reader.spine;
    const body = (document.querySelector('.rd-content') || {}).innerText || '';
    return '---------- 轉寄的郵件 ----------\n寄件者：' + d.author + (d.source ? ' <' + d.source + '>' : '') + '\n主旨：' + d.title + '｜' + (src ? src.titleOf(i) : '') + '\n\n' + body.trim();
  };
  G.readerAfter = (d) => {
    const src = R.reader.src; if (!src) return '';
    const i = R.reader.spine, n = src.spineCount, ui = g();
    const atts = R.reader.attachments;
    const attHtml = atts.length ? '<div class="em-atts"><div class="em-atts-h">' + ic('paperclip', 16) + atts.length + ' 個附件</div><div class="em-att-list">' +
      atts.map((a) => '<button class="em-att" data-act="att-open" data-n="' + a.n + '"><span class="em-att-img"><img src="' + esc(a.src) + '" alt=""></span><span class="em-att-name">' + ic('image', 14) + esc(a.name) + '</span></button>').join('') + '</div></div>' : '';
    const next = [];
    for (let k = i + 1; k < n; k++) next.push(k);
    let nextHtml;
    if (next.length > 2 && !ui.showLater) nextHtml = next.slice(0, 2).map((k) => collapsedMsg(d, k)).join('') + olderPill(next.length - 2, 'em-later');
    else nextHtml = next.map((k) => collapsedMsg(d, k)).join('');
    const pills = '<div class="em-pills"><button class="em-pill" data-act="reply-open">' + ic('reply', 18) + '回覆</button>' +
      '<button class="em-pill" data-act="forward" data-id="' + d.id + '">' + ic('share', 18) + '轉寄</button>' +
      (i < n - 1 ? '<button class="em-pill" data-act="rd-next">' + ic('right', 18) + '下一封：' + esc(src.titleOf(i + 1)) + '</button>' : '<span class="em-end">已讀到最後一封</span>') + '</div>';
    return '<div class="em-after">' + attHtml + pills + (nextHtml ? '<div class="em-thread em-next">' + nextHtml + '</div>' : '') + '</div>' + notesThread(d);
  };
  function notesThread(d) {
    const ui = g();
    const me = A.profile().name;
    const top = A.topNotes(d.id);
    const exp = ui.expanded || (ui.expanded = {});
    const lastId = top.length ? top[top.length - 1].id : null;
    const isOpen = (n) => (exp[n.id] != null ? exp[n.id] : n.id === lastId);
    const card = (n, i) => {
      const h = n.highlightId ? A.hl(n.highlightId) : null;
      const kids = A.children(n.id);
      if (!isOpen(n)) {
        return '<button class="em-msg em-col mine" data-act="gn-toggle" data-id="' + n.id + '">' + V.av(me, 'em-av') +
          '<span class="em-col-from">' + esc(me) + (kids.length ? '<span class="g-cnt">' + (kids.length + 1) + '</span>' : '') + '</span>' +
          '<span class="em-col-snip"><b>第 ' + (i + 1) + ' 輪筆記</b> — ' + esc(U.firstSentence(n.contentMarkdown, 90)) + '</span>' +
          '<span class="em-col-meta">' + (n.isResonated ? ic('star', 14, 'gold') : '') + esc(U.fmtMailDate(n.createdAt)) + '</span></button>';
      }
      return '<article class="em-msg em-open mine"><div class="em-head" data-act="gn-toggle" data-id="' + n.id + '">' + V.av(me, 'em-av') +
        '<div class="em-from"><div><b>' + esc(me) + '</b><span class="em-addr">第 ' + (i + 1) + ' 輪筆記</span></div><div class="em-to plain">寄給 ' + esc(d.author) + '</div></div>' +
        '<div class="em-hr"><span title="' + esc(U.fmtFullDate(n.createdAt)) + '">' + esc(U.fmtMailDate(n.createdAt)) + '（' + esc(U.fmtRel(n.createdAt)) + '）</span>' +
        '<button class="icon-btn sm' + (n.isResonated ? ' star-on' : '') + '" data-act="resonate" data-id="' + n.id + '" title="核心洞見">' + ic('star', 18) + '</button>' +
        '<button class="icon-btn sm" data-act="g-reply-to" data-id="' + n.id + '" title="回覆此則">' + ic('reply', 18) + '</button>' +
        '<button class="icon-btn sm" data-act="del-note" data-id="' + n.id + '" title="刪除">' + ic('trash', 18) + '</button></div></div>' +
        '<div class="em-body">' +
        (h ? '<button class="gn-quote" data-act="jump-hl" data-id="' + h.id + '"><i class="qdot hl-' + h.color + '"></i>「' + esc(h.quotedText) + '」<small>' + esc(h.chapterTitle || '') + '</small></button>' : '') +
        '<div class="md">' + U.md(n.contentMarkdown) + '</div>' +
        (kids.length ? '<div class="gn-kids">' + kids.map((k) => '<div class="gn-kid">' + V.av(me, 'sm') + '<div><small><b>' + esc(me) + '</b> · ' + esc(U.fmtMailDate(k.createdAt)) + '</small><div class="md">' + U.md(k.contentMarkdown) + '</div></div><button class="icon-btn xs" data-act="del-note" data-id="' + k.id + '" title="刪除">' + ic('x', 14) + '</button></div>').join('') + '</div>' : '') +
        '</div></article>';
    };
    const pq = S.drafts.pendingQuote[d.id] ? A.hl(S.drafts.pendingQuote[d.id]) : null;
    const parent = ui.replyParent ? A.note(ui.replyParent) : null;
    const open = ui.replyOpen || pq || parent;
    const draft = S.drafts.reply[d.id] || '';
    return '<section class="g-notes"><div class="g-notes-h"><span>讀書筆記與重讀紀錄</span><small>' + top.length + ' 輪 · ' + A.docNotes(d.id).length + ' 則</small><span class="g-notes-acts"><button class="btn-text sm" data-act="export-doc" data-id="' + d.id + '">' + ic('copy', 16) + '複製 Markdown</button></span></div>' +
      '<div class="em-thread">' + top.map(card).join('') + '</div>' +
      (open
        ? '<div class="g-replybox open"><div class="g-reply-head">' + V.av(me, 'sm') + '<span class="g-reply-kind">' + ic('reply', 16) + '</span><span class="g-reply-chip">' + esc(parent ? me + '（第 ' + (top.indexOf(parent) + 1 || '') + ' 輪筆記）' : d.author) + '</span>' +
          (parent ? '<button class="icon-btn xs" data-act="g-reply-to" data-id="" title="改為回覆作者">' + ic('x', 14) + '</button>' : '') + '</div>' +
          V.quoteBlock(pq, 'clear-pq') +
          (ui.replyPreview ? '<div class="md g-reply-prev">' + (U.md(draft) || '<p class="muted">（沒有內容）</p>') + '</div>' : '<textarea id="g-reply" data-input="reply" data-wiki placeholder="撰寫閱讀筆記、摘要或反思…（支援 Markdown 與 [[雙向連結]]，Ctrl+Enter 傳送）">' + esc(draft) + '</textarea>') +
          '<div class="g-reply-btns"><button class="btn-send" data-act="send-reply">傳送</button>' + V.mdToolbar('g-reply') +
          '<button class="icon-btn sm' + (ui.replyPreview ? ' on' : '') + '" data-act="reply-preview" title="' + (ui.replyPreview ? '編輯' : '預覽') + '">' + ic('eye', 18) + '</button><span class="flex1"></span><button class="icon-btn sm" data-act="discard-reply" title="捨棄草稿">' + ic('trash', 18) + '</button></div></div>'
        : '<div class="g-replyrow"><button class="em-pill" data-act="reply-open">' + ic('reply', 18) + '回覆</button><button class="em-pill" data-act="forward" data-id="' + d.id + '">' + ic('share', 18) + '轉寄</button></div>') +
      '</section>';
  }
  /* ---------- 右側工具列與 300px 抽屜 ---------- */
  function rail() {
    const t = (k, icon, label) => '<button class="g-rail-btn' + (g().drawer === k ? ' on' : '') + '" data-act="drawer" data-k="' + k + '" title="' + label + '">' + ic(icon, 20) + (k === 'pomo' && S.pomo.running ? '<i class="pomo-dot"></i>' : '') + '</button>';
    return '<div class="g-rail">' + t('toc', 'toc', 'EPUB 目錄（TOC）') + t('links', 'link', '雙向連結關聯') + t('pomo', 'timer', '番茄鐘') + t('dict', 'dict', '術語詞典') + '</div>';
  }
  function drawer() {
    const k = g().drawer;
    const title = { toc: '目錄', links: '雙向連結', pomo: '番茄鐘', dict: '術語詞典' }[k];
    return '<div class="g-dw-h"><b>' + title + '</b><button class="icon-btn sm" data-act="drawer" data-k="' + k + '" title="關閉（Esc）">' + ic('x', 18) + '</button></div><div class="g-dw-b" data-keep-scroll="drawer">' +
      (k === 'toc' ? G.tocPanel() : k === 'links' ? linksPanel() : k === 'pomo' ? G.pomoPanel() : dictPanel()) + '</div>';
  }
  G.tocPanel = () => {
    const d = S.open.docId && A.doc(S.open.docId);
    if (!d || !R.reader.src) return '<p class="muted pad">開啟一本書後，這裡會顯示章節目錄與本書劃線。</p>';
    const toc = R.reader.src.toc;
    const hls = A.docHls(d.id);
    return '<div class="toc">' + toc.map((t) => '<button class="toc-i' + (t.spine === R.reader.spine ? ' on' : '') + '" style="padding-left:' + (12 + t.depth * 14) + 'px" data-act="toc-go" data-spine="' + t.spine + '" data-frag="' + esc(t.frag) + '">' + esc(t.label) + '</button>').join('') + '</div>' +
      (hls.length ? '<div class="dw-sec">本書劃線 · ' + hls.length + '</div>' + hls.map((h) => '<button class="dw-hl" data-act="jump-hl" data-id="' + h.id + '"><i class="qdot hl-' + h.color + '"></i><span>' + esc(h.quotedText) + '<small>' + esc(h.chapterTitle || '') + '</small></span></button>').join('') : '');
  };
  function linksPanel() {
    const d = S.open.docId && A.doc(S.open.docId);
    const item = (x, sub) => '<button class="dw-link" data-act="open" data-id="' + x.id + '"><b>' + esc(x.title) + '</b><small>' + sub + '</small></button>';
    if (d) {
      const back = A.backLinks(d.id), out = A.outLinks(d.id);
      return '<div class="dw-sec">連結到本書 · ' + back.length + '</div>' + (back.length ? back.map((b) => b.type === 'note' ? '<button class="dw-link" data-act="open" data-id="' + b.doc.id + '"><b>' + esc(b.doc.title) + '</b><small>' + esc(U.firstSentence(b.note.contentMarkdown, 60)) + '</small></button>' : item(b.doc, '綜合筆記')).join('') : '<p class="muted pad">尚無其他筆記以 [[' + esc(d.title.split('：')[0]) + ']] 連結到本書。</p>') +
        '<div class="dw-sec">本書連出 · ' + out.length + '</div>' + (out.length ? out.map((x) => item(x, esc(x.author))).join('') : '<p class="muted pad">在筆記中輸入 [[ 即可連結其他文獻。</p>');
    }
    const ranked = S.docs.map((x) => ({ x, n: A.backLinks(x.id).length + A.outLinks(x.id).length })).filter((r) => r.n).sort((a, b) => b.n - a.n);
    return '<div class="dw-sec">知識網節點 · ' + ranked.length + '</div>' + (ranked.length ? ranked.map((r) => item(r.x, r.n + ' 條連結')).join('') : '<p class="muted pad">尚無雙向連結。</p>');
  }
  G.pomoPanel = () => {
    const p = S.pomo, total = p.mode === 'focus' ? 1500 : 300;
    const frac = 1 - p.remaining / total, r = 64, c = 2 * Math.PI * r;
    const mm = String(Math.floor(p.remaining / 60)).padStart(2, '0'), ss = String(p.remaining % 60).padStart(2, '0');
    return '<div class="pomo"><div class="seg wide"><button class="' + (p.mode === 'focus' ? 'on' : '') + '" data-act="pomo-mode" data-m="focus">專注 25 分</button><button class="' + (p.mode === 'break' ? 'on' : '') + '" data-act="pomo-mode" data-m="break">休息 5 分</button></div>' +
      '<svg class="pomo-ring" viewBox="0 0 160 160"><circle cx="80" cy="80" r="' + r + '" class="bg"/><circle cx="80" cy="80" r="' + r + '" class="fg" stroke-dasharray="' + c + '" stroke-dashoffset="' + c * (1 - frac) + '" transform="rotate(-90 80 80)"/><text x="80" y="88" text-anchor="middle" data-pomo-time>' + mm + ':' + ss + '</text></svg>' +
      '<div class="pomo-btns"><button class="btn-fill" data-act="pomo-toggle">' + ic(p.running ? 'pause' : 'play', 16) + (p.running ? '暫停' : '開始') + '</button><button class="btn-text" data-act="pomo-reset">重設</button></div>' +
      '<p class="muted center">今日已完成 ' + p.rounds + ' 個專注回合</p></div>';
  };
  function dictPanel() {
    const q = (g().glossQ || '').trim().toLowerCase();
    const list = S.glossary.filter((x) => !q || (x.term + ' ' + x.definition).toLowerCase().includes(q));
    const inBooks = q ? S.highlights.filter((h) => h.quotedText.toLowerCase().includes(q)).slice(0, 6) : [];
    return '<div class="dict-s">' + ic('search', 16) + '<input id="g-gloss" data-input="gloss" placeholder="查詢個人詞庫" value="' + esc(g().glossQ || '') + '" autocomplete="off"></div>' +
      (list.length ? list.map((x) => '<div class="dict-i"><div><b>' + esc(x.term) + '</b>' + (x.bookId && A.doc(x.bookId) ? '<small>' + esc(A.doc(x.bookId).title.split('：')[0]) + '</small>' : '') + '</div><p>' + esc(x.definition) + '</p><button class="icon-btn xs" data-act="del-gloss" data-id="' + x.id + '" title="刪除">' + ic('x', 14) + '</button></div>').join('') : '<p class="muted pad">' + (q ? '詞庫中沒有「' + esc(g().glossQ) + '」' : '詞庫是空的') + '</p>') +
      (inBooks.length ? '<div class="dw-sec">出現在劃線中</div>' + inBooks.map((h) => '<button class="dw-hl" data-act="jump-hl" data-id="' + h.id + '"><i class="qdot hl-' + h.color + '"></i><span>' + esc(h.quotedText) + '</span></button>').join('') : '') +
      '<div class="dw-sec">加入詞庫</div><div class="dict-add"><input id="g-gterm" placeholder="術語" value="' + esc(g().glossQ || '') + '"><textarea id="g-gdef" placeholder="定義或個人解釋"></textarea><button class="btn-fill sm" data-act="add-gloss">加入</button></div>';
  }

  /* ---------- 右下角浮動撰寫 / 匯入視窗 ---------- */
  function compose() {
    const c = g().compose;
    if (!c) return '';
    const dr = S.drafts.compose;
    const title = c.tab === 'import' ? '匯入文獻' : dr.title || '新增綜合筆記';
    if (c.min) return '<div class="g-compose min"><div class="g-cp-h" data-act="cp-min"><b>' + esc(title) + '</b><span class="g-cp-hb"><button class="icon-btn xs" data-act="cp-min" title="展開">' + ic('up', 16) + '</button><button class="icon-btn xs" data-act="cp-close" title="關閉並存為草稿">' + ic('x', 16) + '</button></span></div></div>';
    const tab = (k, l) => '<button class="' + (c.tab === k ? 'on' : '') + '" data-act="cp-tab" data-tab="' + k + '">' + l + '</button>';
    return (c.max ? '<div class="g-cp-back" data-act="cp-max"></div>' : '') +
      '<div class="g-compose' + (c.max ? ' max' : '') + '" role="dialog" aria-label="匯入 / 新增筆記">' +
      '<div class="g-cp-h"><b>' + esc(title) + '</b><span class="g-cp-hb"><button class="icon-btn xs" data-act="cp-min" title="最小化">' + ic('minus', 16) + '</button><button class="icon-btn xs" data-act="cp-max" title="' + (c.max ? '還原' : '放大') + '">' + ic(c.max ? 'minimize' : 'maximize', 14) + '</button><button class="icon-btn xs" data-act="cp-close" title="關閉（自動存為草稿）">' + ic('x', 16) + '</button></span></div>' +
      '<div class="g-cp-tabs">' + tab('import', '匯入文獻') + tab('note', '撰寫綜合筆記') + '</div>' +
      (c.tab === 'import' ? importPane() : notePane()) + '</div>';
  }
  function importPane() {
    const recent = S.docs.filter((d) => !d.isSample && !d.isNote).slice(0, 4);
    return '<div class="g-cp-b"><div class="drop" data-drop>' + ic('upload', 36) + '<b>拖放 .epub / .pdf / .md 檔案至此</b><span>EPUB 2 / 3 會自動解析書名、作者、封面、目錄與預估閱讀時長</span><span class="drop-btns"><button class="btn-fill" data-act="pick-file">選擇檔案</button><button class="btn-text" data-act="pick-vault">' + ic('layers', 18) + '匯入 Obsidian 資料夾</button></span></div>' +
      '<div class="url-row">' + ic('globe', 18) + '<input id="g-url" placeholder="貼上文章網址以擷取正文" autocomplete="off"><button class="btn-text" data-act="url-import">擷取</button></div>' +
      (recent.length ? '<div class="dw-sec">最近匯入</div>' + recent.map((d) => '<button class="dw-link" data-act="open" data-id="' + d.id + '"><b>' + esc(d.title) + '</b><small>' + esc(d.author) + ' · ' + V.fileChip(d) + '</small></button>').join('') : '') + '</div>';
  }
  function notePane() {
    const dr = S.drafts.compose;
    const q = dr.quote ? A.hl(dr.quote.hlId) : null;
    const body = dr.blocks.join('\n\n');
    return '<div class="g-cp-b note"><input id="c-title" class="cp-title" data-input="c-title" placeholder="標題" value="' + esc(dr.title) + '" autocomplete="off">' +
      '<div class="cp-tags">' + S.tags.map((t) => '<button class="chip tc-' + t.color + (dr.tagIds.includes(t.id) ? ' on' : ' off') + '" data-act="cp-tag" data-id="' + t.id + '">' + esc(t.name) + '</button>').join('') + '</div>' +
      V.quoteBlock(q, 'cp-unquote') + V.mdToolbar('c-body') +
      '<textarea id="c-body" data-input="c-body" data-wiki placeholder="跨書心得…  輸入 [[ 連結其他文獻；可在開頭加入 YAML frontmatter">' + esc(body) + '</textarea>' +
      '<div class="g-cp-f"><button class="btn-send" data-act="cp-send">傳送</button><button class="btn-text sm" data-act="cp-fm">插入 frontmatter</button><span class="flex1"></span><button class="icon-btn sm" data-act="cp-discard" title="捨棄">' + ic('trash', 18) + '</button></div></div>';
  }
})();
