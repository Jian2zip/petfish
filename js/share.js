/* 段落分享：產生引文圖卡（Canvas）、系統分享、社群連結、複製與下載 */
(function () {
  const R = window.R, U = R.u, esc = U.esc;
  const SH = (R.share = {});
  const SITE = () => location.origin + location.pathname.replace(/index\.html$/, '');

  /* 逐字／逐詞折行（拉丁字詞不拆開，中日文逐字） */
  function wrap(ctx, text, maxW) {
    const toks = text.match(/[A-Za-z0-9'’\-.,;:!?"“”()]+|\s+|[\s\S]/g) || [];
    const lines = []; let cur = '';
    const CLOSE = /^[，。、；：！？」』）〕】》”’,.;:!?)]$/, OPEN = /^[「『（〔【《“‘(]$/;
    let pend = '';
    toks.forEach((t) => {
      if (/^\s+$/.test(t)) { cur += cur ? ' ' : ''; return; }
      if (OPEN.test(t)) { pend += t; return; }              // 開括號：與下一字同行（避頭尾）
      t = pend + t; pend = '';
      if (CLOSE.test(t)) { cur += t; return; }               // 標點不排在行首（容許略超出）
      if (ctx.measureText(cur + t).width > maxW && cur) { lines.push(cur.trimEnd()); cur = t; } else cur += t;
    });
    cur += pend;
    if (cur.trim()) lines.push(cur.trimEnd());
    return lines;
  }

  SH.card = async (o) => {
    const W = 1080, H = 1350, PAD = 96;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    const fam = getComputedStyle(document.documentElement).getPropertyValue('--font-reading').trim() || 'serif';
    const ui = getComputedStyle(document.documentElement).getPropertyValue('--font-ui').trim() || 'sans-serif';
    try { await document.fonts.load('600 48px ' + fam, o.text.slice(0, 20)); await document.fonts.ready; } catch (e) {}
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#101010'; ctx.fillRect(0, 0, W, 14);
    // 引號
    ctx.fillStyle = '#E5E5E5'; ctx.font = '700 260px Georgia, serif'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('\u201C', PAD - 12, 330);
    // 內文：自動縮小字級直到放得下
    const body = o.text.length > 320 ? o.text.slice(0, 319) + '…' : o.text;
    const maxH = 700;
    let size = 60, lines;
    for (; size >= 32; size -= 2) {
      ctx.font = '500 ' + size + 'px ' + fam;
      lines = wrap(ctx, body, W - PAD * 2);
      if (lines.length * size * 1.62 <= maxH) break;
    }
    ctx.fillStyle = '#101010'; ctx.font = '500 ' + size + 'px ' + fam;
    let y = 400;
    lines.forEach((ln) => { ctx.fillText(ln, PAD, y); y += size * 1.62; });
    // 出處
    const by = H - 230;
    ctx.fillStyle = '#E5E5E5'; ctx.fillRect(PAD, by - 46, W - PAD * 2, 2);
    ctx.beginPath(); ctx.arc(PAD + 40, by + 38, 40, 0, Math.PI * 2); ctx.fillStyle = U.avatarColor(o.author); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '700 36px ' + ui; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(U.initials(o.author), PAD + 40, by + 40);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#101010'; ctx.font = '700 38px ' + ui; ctx.fillText(clip(ctx, o.author, W - PAD * 2 - 110), PAD + 104, by + 30);
    ctx.fillStyle = '#777'; ctx.font = '400 30px ' + ui;
    ctx.fillText(clip(ctx, '《' + o.title + '》' + (o.chapter ? ' · ' + o.chapter : ''), W - PAD * 2 - 110), PAD + 104, by + 76);
    ctx.fillStyle = '#B5B5B5'; ctx.font = '600 26px ' + ui; ctx.textAlign = 'right';
    ctx.fillText('ThreadRead', W - PAD, H - 60);
    return c;
  };
  function clip(ctx, s, w) { if (ctx.measureText(s).width <= w) return s; while (s.length > 1 && ctx.measureText(s + '…').width > w) s = s.slice(0, -1); return s + '…'; }

  const shortText = (o) => (o.text.length > 200 ? o.text.slice(0, 199) + '…' : o.text);
  const cite = (o) => '— ' + o.author + '，《' + o.title + '》' + (o.chapter ? '，' + o.chapter : '');
  SH.plain = (o) => '「' + shortText(o) + '」\n' + cite(o);
  SH.markdown = (o) => '> ' + o.text + '\n\n' + cite(o);

  SH.open = async (o) => {
    const url = SITE();
    const wrap = document.createElement('div');
    wrap.className = 'dlg-back';
    const q = encodeURIComponent, txt = q(SH.plain(o));
    const links = [
      ['Threads', 'https://www.threads.net/intent/post?text=' + q(SH.plain(o) + '\n' + url)],
      ['X', 'https://twitter.com/intent/tweet?text=' + txt + '&url=' + q(url)],
      ['Facebook', 'https://www.facebook.com/sharer/sharer.php?u=' + q(url) + '&quote=' + txt],
      ['LINE', 'https://social-plugins.line.me/lineit/share?url=' + q(url) + '&text=' + txt],
      ['Telegram', 'https://t.me/share/url?url=' + q(url) + '&text=' + txt],
      ['Email', 'mailto:?subject=' + q('《' + o.title + '》的一段話') + '&body=' + q(SH.plain(o) + '\n\n' + url)],
    ];
    wrap.innerHTML = '<div class="dlg sh" role="dialog" aria-modal="true" aria-label="分享段落"><h3>分享段落</h3>' +
      '<div class="sh-prev"><span class="muted">正在產生圖卡…</span></div>' +
      '<div class="sh-row">' + (navigator.share ? '<button class="btn-fill" data-sh="native">分享…</button>' : '') + '<button class="' + (navigator.share ? 'btn-text' : 'btn-fill') + '" data-sh="img">儲存圖片</button><button class="btn-text" data-sh="copy">複製引文</button><button class="btn-text" data-sh="md">複製 Markdown</button></div>' +
      '<div class="sh-sub">分享到</div><div class="sh-links">' + links.map((l) => '<a class="sh-l" target="_blank" rel="noopener noreferrer" href="' + esc(l[1]) + '">' + l[0] + '</a>').join('') + '</div>' +
      '<div class="dlg-btns"><button class="btn-text" data-sh="close">關閉</button></div></div>';
    document.body.appendChild(wrap);
    const close = () => wrap.remove();
    let blob = null;
    SH.card(o).then((cv) => {
      const prev = wrap.querySelector('.sh-prev'); if (!prev.isConnected) return;
      prev.innerHTML = '<img alt="引文圖卡預覽" src="' + cv.toDataURL('image/png') + '">';
      cv.toBlob((b) => { blob = b; }, 'image/png');
    }).catch(() => { wrap.querySelector('.sh-prev').textContent = '圖卡產生失敗，仍可複製或分享文字。'; });
    const getBlob = async () => { for (let i = 0; i < 30 && !blob; i++) await new Promise((r) => setTimeout(r, 100)); return blob; };
    wrap.addEventListener('click', async (e) => {
      if (e.target === wrap) return close();
      const b = e.target.closest('[data-sh]'); if (!b) return;
      const k = b.dataset.sh;
      if (k === 'close') close();
      else if (k === 'copy') U.copy(SH.plain(o) + '\n' + url, '已複製引文');
      else if (k === 'md') U.copy(SH.markdown(o), '已複製 Markdown');
      else if (k === 'img') {
        const bl = await getBlob(); if (!bl) return U.toast('圖卡尚未完成');
        const a = document.createElement('a'); a.href = URL.createObjectURL(bl); a.download = (o.title + '-引文').replace(/[\\/:*?"<>|]/g, '_') + '.png';
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      } else if (k === 'native') {
        const bl = await getBlob();
        const data = { text: SH.plain(o), url };
        try {
          const f = bl && new File([bl], 'quote.png', { type: 'image/png' });
          if (f && navigator.canShare && navigator.canShare({ files: [f] })) data.files = [f];
          await navigator.share(data);
        } catch (err) { if (err && err.name !== 'AbortError') U.toast('無法開啟系統分享'); }
      }
    });
    const onKey = (e) => { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', onKey, true); } };
    document.addEventListener('keydown', onKey, true);
  };
})();
