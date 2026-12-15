/* EPUB 2/3 解析管線：container.xml → OPF → Spine / TOC（Nav 或 NCX）→ 章節淨化渲染 */
(function () {
  const U = R.u;
  const E = (R.epub = {});

  const dirOf = (p) => (p.includes('/') ? p.slice(0, p.lastIndexOf('/') + 1) : '');
  const resolve = (base, href) => {
    if (!href) return '';
    if (/^[a-z]+:/i.test(href)) return href;
    const [path, frag] = href.split('#');
    const parts = (dirOf(base) + path).split('/');
    const out = [];
    for (const p of parts) { if (p === '..') out.pop(); else if (p !== '.' && p !== '') out.push(p); }
    let r = out.join('/');
    try { r = decodeURIComponent(r); } catch (e) {}
    return r + (frag ? '#' + frag : '');
  };
  const xml = (txt) => new DOMParser().parseFromString(txt, 'application/xml');
  const tags = (doc, name) => [...doc.getElementsByTagNameNS('*', name)];
  const first = (doc, name) => { const t = tags(doc, name)[0]; return t ? t.textContent.trim() : ''; };

  function parseXhtml(txt) {
    let doc = new DOMParser().parseFromString(txt, 'application/xhtml+xml');
    if (doc.getElementsByTagName('parsererror').length) doc = new DOMParser().parseFromString(txt, 'text/html');
    return doc;
  }

  async function openPackage(zip) {
    const container = xml(await zip.text('META-INF/container.xml'));
    const rf = tags(container, 'rootfile')[0];
    if (!rf) throw new Error('container.xml 缺少 rootfile');
    const opfPath = rf.getAttribute('full-path');
    const opf = xml(await zip.text(opfPath));
    const manifest = new Map();
    tags(opf, 'item').forEach((it) => manifest.set(it.getAttribute('id'), {
      id: it.getAttribute('id'),
      href: resolve(opfPath, it.getAttribute('href')),
      type: it.getAttribute('media-type') || '',
      props: it.getAttribute('properties') || '',
    }));
    const spineEl = tags(opf, 'spine')[0];
    const spine = tags(opf, 'itemref')
      .filter((r) => r.getAttribute('linear') !== 'no')
      .map((r) => manifest.get(r.getAttribute('idref')))
      .filter((m) => m && /html|xml/.test(m.type));
    const meta = {
      title: first(opf, 'title') || '未命名書籍',
      author: tags(opf, 'creator').map((c) => c.textContent.trim()).filter(Boolean).join('、') || '佚名',
      publisher: first(opf, 'publisher'),
      language: first(opf, 'language') || 'zh',
    };
    // 封面
    let cover = [...manifest.values()].find((m) => /cover-image/.test(m.props));
    if (!cover) {
      const cm = tags(opf, 'meta').find((m) => m.getAttribute('name') === 'cover');
      if (cm) cover = manifest.get(cm.getAttribute('content'));
    }
    if (!cover) cover = [...manifest.values()].find((m) => /image/.test(m.type) && /cover/i.test(m.id + m.href));
    // 目錄：EPUB3 Nav 優先，退回 NCX
    let toc = [];
    const nav = [...manifest.values()].find((m) => /\bnav\b/.test(m.props));
    const spineIndexOf = (href) => {
      const path = href.split('#')[0];
      return spine.findIndex((s) => s.href === path);
    };
    try {
      if (nav) {
        const nd = parseXhtml(await zip.text(nav.href));
        const navs = [...nd.getElementsByTagName('nav')];
        const tocNav = navs.find((n) => /toc/.test(n.getAttribute('epub:type') || n.getAttributeNS('http://www.idpf.org/2007/ops', 'type') || '')) || navs[0];
        if (tocNav) {
          const walk = (ol, depth) => {
            [...ol.children].forEach((li) => {
              const a = [...li.children].find((c) => /^(a|span)$/i.test(c.localName));
              if (a) {
                const href = a.getAttribute('href') ? resolve(nav.href, a.getAttribute('href')) : '';
                toc.push({ label: a.textContent.replace(/\s+/g, ' ').trim(), spine: href ? spineIndexOf(href) : -1, frag: href.split('#')[1] || '', depth });
              }
              const sub = [...li.children].find((c) => /^ol$/i.test(c.localName));
              if (sub) walk(sub, depth + 1);
            });
          };
          const ol = [...tocNav.children].find((c) => /^ol$/i.test(c.localName));
          if (ol) walk(ol, 0);
        }
      }
      if (!toc.length) {
        const ncxId = spineEl && spineEl.getAttribute('toc');
        const ncx = (ncxId && manifest.get(ncxId)) || [...manifest.values()].find((m) => /ncx/.test(m.type));
        if (ncx) {
          const nd = xml(await zip.text(ncx.href));
          const walk = (parent, depth) => {
            [...parent.children].filter((c) => c.localName === 'navPoint').forEach((np) => {
              const label = np.getElementsByTagNameNS('*', 'text')[0];
              const content = np.getElementsByTagNameNS('*', 'content')[0];
              const href = content ? resolve(ncx.href, content.getAttribute('src')) : '';
              toc.push({ label: label ? label.textContent.trim() : '—', spine: spineIndexOf(href), frag: href.split('#')[1] || '', depth });
              walk(np, depth + 1);
            });
          };
          const map = nd.getElementsByTagNameNS('*', 'navMap')[0];
          if (map) walk(map, 0);
        }
      }
    } catch (e) { console.warn('TOC 解析失敗', e); }
    toc = toc.filter((t) => t.spine >= 0);
    return { zip, opfPath, manifest, spine, meta, cover, toc };
  }

  const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', svg: 'image/svg+xml', webp: 'image/webp' };

  /* 淨化章節：移除腳本、樣式、事件屬性；圖片改為 blob URL；內部連結改為事件委派 */
  async function renderChapter(pkg, i, blobUrls) {
    const item = pkg.spine[i];
    const doc = parseXhtml(await pkg.zip.text(item.href));
    const body = doc.body || doc.getElementsByTagName('body')[0] || doc.documentElement;
    body.querySelectorAll('script,style,link,iframe,object,embed,form,input,button,textarea,select,meta,base,audio,video').forEach((n) => n.remove());
    const all = body.querySelectorAll('*');
    for (const el of all) {
      for (const a of [...el.attributes]) {
        const n = a.name.toLowerCase();
        if (n.startsWith('on') || n === 'style' || n === 'srcset') el.removeAttribute(a.name);
      }
    }
    const imgs = [...body.querySelectorAll('img, image')];
    for (const img of imgs) {
      const attr = img.localName === 'image' ? (img.getAttribute('href') != null ? 'href' : 'xlink:href') : 'src';
      const src = img.getAttribute(attr) || img.getAttributeNS('http://www.w3.org/1999/xlink', 'href');
      if (!src || /^(data|blob):/.test(src)) continue;
      if (/^https?:/i.test(src)) { img.removeAttribute(attr); continue; }
      const path = resolve(item.href, src).split('#')[0];
      try {
        if (!blobUrls.has(path)) {
          const ext = (path.split('.').pop() || '').toLowerCase();
          blobUrls.set(path, URL.createObjectURL(new Blob([await pkg.zip.bytes(path)], { type: MIME[ext] || 'image/*' })));
        }
        if (img.localName === 'image') img.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', blobUrls.get(path)), img.setAttribute('href', blobUrls.get(path));
        else { img.setAttribute('src', blobUrls.get(path)); img.setAttribute('data-name', path); }
      } catch (e) { img.removeAttribute(attr); }
    }
    body.querySelectorAll('a[href]').forEach((a) => {
      const href = a.getAttribute('href');
      if (/^https?:/i.test(href)) { a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener'); return; }
      if (/^[a-z]+:/i.test(href)) { a.removeAttribute('href'); return; }
      const target = href.startsWith('#') ? item.href + href : resolve(item.href, href);
      a.setAttribute('data-epub-href', target);
      a.setAttribute('href', '#');
    });
    const wrap = document.createElement('div');
    for (const c of [...body.childNodes]) wrap.appendChild(document.importNode(c, true));
    return wrap;
  }

  /* 匯入：解析中繼資料、封面縮圖、預估時長與首段摘要 */
  E.importEpub = async function (buf) {
    const zip = R.unzip(buf);
    const pkg = await openPackage(zip);
    if (!pkg.spine.length) throw new Error('EPUB 沒有可閱讀的章節');
    const chapterLengths = [];
    let minutes = 0, excerpt = '';
    const titles = [];
    for (const s of pkg.spine) {
      let text = '';
      try {
        const d = parseXhtml(await zip.text(s.href));
        const b = d.body || d.documentElement;
        b.querySelectorAll && b.querySelectorAll('script,style').forEach((n) => n.remove());
        text = (b.textContent || '').replace(/\s+/g, ' ').trim();
        const h = b.querySelector && b.querySelector('h1,h2,h3,title');
        titles.push(h ? h.textContent.trim() : '');
        if (!excerpt && b.querySelectorAll) {
          const p = [...b.querySelectorAll('p')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()).find((x) => x.length > 30);
          if (p) excerpt = p.slice(0, 140);
        }
      } catch (e) { titles.push(''); }
      const c = U.countReading(text);
      chapterLengths.push(Math.max(1, text.length));
      minutes += c.minutes;
    }
    let coverUrl = '';
    if (pkg.cover) {
      try {
        const bytes = await zip.bytes(pkg.cover.href);
        coverUrl = await thumb(new Blob([bytes], { type: pkg.cover.type || 'image/jpeg' }));
      } catch (e) {}
    }
    const totalChars = chapterLengths.reduce((a, b) => a + b, 0);
    return {
      meta: pkg.meta,
      toc: pkg.toc.length ? pkg.toc : pkg.spine.map((s, i) => ({ label: titles[i] || '第 ' + (i + 1) + ' 節', spine: i, frag: '', depth: 0 })),
      spineTitles: titles,
      chapterLengths,
      estimatedMinutes: Math.max(1, Math.round(minutes)),
      pageCount: Math.max(1, Math.round(totalChars / 700)),
      excerpt,
      coverUrl,
    };
  };

  function thumb(blob) {
    return new Promise((res) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        const w = 120, h = Math.round((img.height / img.width) * w) || 160;
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        let d = c.toDataURL('image/webp', 0.8);
        if (!d.startsWith('data:image/webp')) d = c.toDataURL('image/jpeg', 0.8);
        res(d);
      };
      img.onerror = () => { URL.revokeObjectURL(url); res(''); };
      img.src = url;
    });
  }

  /* 統一的書籍來源介面：{ spineCount, toc, titleOf(i), load(i) → Element, resolveHref(href) } */
  E.sourceFromEpub = async function (buf, doc) {
    const pkg = await openPackage(R.unzip(buf));
    const blobUrls = new Map();
    return {
      kind: 'epub',
      spineCount: pkg.spine.length,
      toc: doc.toc && doc.toc.length ? doc.toc : pkg.toc,
      titleOf: (i) => (doc.spineTitles && doc.spineTitles[i]) || ((doc.toc || []).find((t) => t.spine === i) || {}).label || '第 ' + (i + 1) + ' 節',
      load: (i) => renderChapter(pkg, i, blobUrls),
      resolveHref: (href) => {
        const [path, frag] = href.split('#');
        return { spine: pkg.spine.findIndex((s) => s.href === path), frag: frag || '' };
      },
      dispose: () => blobUrls.forEach((u) => URL.revokeObjectURL(u)),
    };
  };

  /* 內建範例 / Markdown / 筆記：以 HTML 章節陣列構成的來源 */
  E.sourceFromChapters = function (chapters) {
    return {
      kind: 'inline',
      spineCount: chapters.length,
      toc: chapters.map((c, i) => ({ label: c.title, spine: i, frag: '', depth: 0 })),
      titleOf: (i) => (chapters[i] || {}).title || '',
      load: async (i) => { const d = document.createElement('div'); d.innerHTML = chapters[i].html; return d; },
      resolveHref: () => ({ spine: -1, frag: '' }),
      dispose: () => {},
    };
  };

  /* Markdown 檔：依 # / ## 標題切分章節 */
  E.chaptersFromMarkdown = function (src, fallbackTitle) {
    const body = String(src).replace(/^---\n[\s\S]*?\n---\s*\n?/, '');
    const parts = body.split(/\n(?=#{1,2}\s)/);
    const ch = parts.map((p) => {
      const h = p.match(/^#{1,2}\s+(.*)/);
      return { title: h ? h[1].trim() : fallbackTitle, html: U.md(p) };
    }).filter((c) => c.html.trim());
    return ch.length ? ch : [{ title: fallbackTitle, html: U.md(body) }];
  };
})();
