/* Obsidian 資料夾匯入：整個 vault 一次匯入，資料夾 → 標籤，frontmatter → 屬性／別名／關鍵字，
   [[wikilinks]] 自動成為雙向連結。重新匯入同一個資料夾時，以檔案路徑比對並就地更新（不會重複）。 */
(function () {
  const U = R.u, S = R.S, A = R.A;
  const VT = (R.vault = {});
  const relOf = (f) => String(f._rel || f.webkitRelativePath || f.name).replace(/\\/g, '/');
  const arr = (v) => (Array.isArray(v) ? v : v ? String(v).split(/\s*,\s*/) : []).map((x) => String(x).trim()).filter(Boolean);
  const cleanFolder = (s) => s.replace(/^[_\d\s.-]+/, '').trim() || s;
  const HIDE_PROPS = new Set(['title', 'aliases', 'tags', 'summary', 'cssclasses', 'cssclass']);

  VT.looksLikeVault = (files) => files.some((f) => relOf(f).includes('/')) && files.some((f) => /\.md$/i.test(f.name));

  function parseDate(v) {
    if (!v) return null;
    const m = String(v).match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/);
    return m ? new Date(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 9, m[5] ? +m[5] : 0).toISOString() : null;
  }
  function propsHtml(fm, keywords, aliases) {
    const rows = Object.keys(fm).filter((k) => !HIDE_PROPS.has(k) && fm[k] !== '' && fm[k] != null).map((k) => {
      const v = Array.isArray(fm[k]) ? fm[k].map(U.mdInline).join('、') : U.mdInline(String(fm[k]));
      return '<tr><th>' + U.esc(k) + '</th><td>' + v + '</td></tr>';
    });
    if (aliases.length) rows.unshift('<tr><th>別名</th><td>' + aliases.map(U.esc).join('、') + '</td></tr>');
    if (keywords.length) rows.unshift('<tr><th>標籤</th><td>' + keywords.map((k) => '<span class="kw">#' + U.esc(k) + '</span>').join(' ') + '</td></tr>');
    if (!rows.length) return '';
    return '<details class="props"><summary>屬性 · ' + rows.length + '</summary><table>' + rows.join('') + '</table></details>';
  }
  function chaptersFor(body, title) {
    const plainLen = body.replace(/[#>*_`|\-\[\]]/g, '').length;
    let parts = [body];
    if (plainLen > 6000 && /\n##\s/.test(body)) {
      parts = ('\n' + body).split(/\n(?=##?\s)/).map((p) => p.replace(/^\n/, '')).filter((p) => p.trim());
      if (parts.length > 1 && !/^#/.test(parts[0])) { parts[1] = parts[0] + '\n\n' + parts[1]; parts.shift(); }
    }
    return parts.map((p, i) => {
      const h = p.match(/^#{1,2}\s+(.+)$/m);
      return { title: i === 0 || !h ? (parts.length > 1 && h ? h[1].trim() : title) : h[1].trim(), html: U.md(p, { noFm: true }) };
    });
  }

  /* files：File 陣列（來自資料夾選擇器或拖放；每個帶 webkitRelativePath 或 _rel） */
  VT.import = async (files, opts) => {
    opts = opts || {};
    const status = opts.status === 'inbox' ? 'inbox' : 'archived';
    let list = files.filter((f) => /\.md$/i.test(f.name) && !relOf(f).split('/').some((p) => p.startsWith('.')));
    if (!list.length) { U.toast('資料夾裡沒有 .md 筆記'); return { added: 0, updated: 0 }; }
    const first = relOf(list[0]).split('/');
    const root = first.length > 1 && list.every((f) => relOf(f).split('/')[0] === first[0]) ? first[0] + '/' : '';
    const byPath = new Map(S.docs.filter((d) => d.vaultPath).map((d) => [d.vaultPath, d]));
    const tagByName = new Map(S.tags.map((t) => [t.name, t]));
    const COLORS = ['blue', 'green', 'purple', 'orange', 'red', 'teal'];
    const newTags = [];
    const folderTag = (name) => {
      if (!name) return null;
      if (tagByName.has(name)) return tagByName.get(name);
      const t = { id: U.uid('t'), name, color: COLORS[(S.tags.length + newTags.length) % COLORS.length] };
      tagByName.set(name, t); newTags.push(t);
      return t;
    };
    const changed = [], replyJobs = [];
    let added = 0, updated = 0, k = 0;
    for (const f of list) {
      k++;
      if (k % 40 === 0) { U.toast('正在匯入 Obsidian 筆記 ' + k + ' / ' + list.length); await new Promise((r) => setTimeout(r, 0)); }
      let text;
      try { text = (await f.text()).replace(/\r\n?/g, '\n').replace(/^﻿/, ''); } catch (e) { continue; }
      const path = relOf(f).slice(root.length);
      const segs = path.split('/');
      const name = segs[segs.length - 1].replace(/\.md$/i, '');
      const folderRaw = segs.length > 1 ? segs[0] : '';
      const folder = folderRaw ? cleanFolder(folderRaw) : '';
      const sub = segs.slice(1, -1).join(' / ');
      const fm = U.parseFrontmatter(text);
      const body = text.replace(/^---\n[\s\S]*?\n---\s*\n?/, '');
      const title = (typeof fm.title === 'string' && fm.title.trim()) || name;
      const aliases = arr(fm.aliases);
      const keywords = arr(fm.tags).map((x) => x.replace(/^#/, ''));
      let chapters, parsed = null;
      if (R.annot.detect(text)) { parsed = R.annot.parse(text, title); chapters = parsed.chapters; }
      else chapters = chaptersFor(body, title);
      const props = propsHtml(fm, keywords, aliases);
      if (props) chapters[0] = { title: chapters[0].title, html: props + chapters[0].html };
      const plain = chapters.map((c) => c.html.replace(/<details class="props">[\s\S]*?<\/details>/, '').replace(/<[^>]+>/g, ' ')).join(' ').replace(/\s+/g, ' ').trim();
      const c = U.countReading(plain);
      const mins = Math.max(1, Math.round(c.minutes));
      const author = arr(fm.author || fm.authors).join('、') || folder || '我的筆記';
      const ex = byPath.get(path);
      const tag = folderTag(folder);
      const base = {
        format: 'md', vault: true, vaultPath: path, title, author, source: (folder || 'Obsidian') + (sub ? ' / ' + sub : ''), aliases, keywords,
        wikiTargets: U.wikilinks(text), noteType: typeof fm.type === 'string' ? fm.type : '', chapters,
        chapterLengths: chapters.map((x) => x.html.replace(/<[^>]+>/g, '').length),
        excerptSummary: (typeof fm.summary === 'string' && fm.summary) || U.firstSentence(plain, 90),
        estimatedMinutes: mins, pageCount: Math.max(1, Math.round(plain.length / 1200)), depthCategory: mins > 45 ? 'deep' : 'short',
        annotations: parsed ? parsed.stats : null, filePath: 'obsidian/' + path,
      };
      const created = parseDate(fm.created || fm.date) || new Date(f.lastModified || Date.now()).toISOString();
      const modified = parseDate(fm.updated) || new Date(f.lastModified || Date.now()).toISOString();
      let d;
      if (ex) {
        d = Object.assign(ex, base, { updatedAt: modified });
        if (tag && !d.tagIds.includes(tag.id)) d.tagIds = d.tagIds.concat(tag.id);
        R.store.dropSource(d.id);
        updated++;
      } else {
        d = Object.assign({
          id: U.uid('v'), fileHash: '', status, isUnread: status === 'inbox', isStarred: false, progressPercent: 0, lastCfi: '', coverUrl: '',
          snoozeUntil: null, tagIds: tag ? [tag.id] : [], createdAt: created, updatedAt: modified,
        }, base);
        S.docs.push(d);
        byPath.set(path, d);
        added++;
        if (parsed && parsed.replies.length) replyJobs.push([d, parsed.replies]);
      }
      changed.push(d);
    }
    if (newTags.length) { S.tags.push(...newTags); await R.db.putMany('tags', newTags); }
    await R.db.putMany('docs', changed);
    replyJobs.forEach(([d, rs]) => R.annot.importReplies(d, rs, d.chapters));
    A.linksChanged();
    A.sortDocs();
    R.emit();
    U.toast('Obsidian 匯入完成：新增 ' + added + ' 篇、更新 ' + updated + ' 篇' + (newTags.length ? '，建立 ' + newTags.length + ' 個資料夾標籤' : ''));
    return { added, updated, total: list.length };
  };

  /* 拖放資料夾：遞迴讀取 DataTransfer 中的目錄 */
  VT.filesFromDrop = async (dt) => {
    const items = [...(dt.items || [])].map((it) => (it.webkitGetAsEntry ? it.webkitGetAsEntry() : null)).filter(Boolean);
    if (!items.some((e) => e.isDirectory)) return null;
    const out = [];
    const walk = async (entry, prefix) => {
      if (entry.isFile) {
        const f = await new Promise((res, rej) => entry.file(res, rej)).catch(() => null);
        if (f) { f._rel = prefix + f.name; out.push(f); }
      } else if (entry.isDirectory) {
        const reader = entry.createReader();
        let batch;
        do {
          batch = await new Promise((res) => reader.readEntries(res, () => res([])));
          for (const e of batch) await walk(e, prefix + entry.name + '/');
        } while (batch.length);
      }
    };
    for (const e of items) await walk(e, '');
    return out;
  };
})();
