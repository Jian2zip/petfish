/* 最小 ZIP 讀取器：中央目錄解析 + DecompressionStream('deflate-raw') 解壓（無需外部函式庫） */
(function () {
  R.unzip = function (buf) {
    const u8 = new Uint8Array(buf), dv = new DataView(buf);
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('不是有效的 EPUB（ZIP）檔案');
    const count = dv.getUint16(eocd + 10, true);
    let off = dv.getUint32(eocd + 16, true);
    const entries = new Map(), lower = new Map();
    const td = new TextDecoder();
    for (let n = 0; n < count; n++) {
      if (dv.getUint32(off, true) !== 0x02014b50) break;
      const method = dv.getUint16(off + 10, true);
      const csize = dv.getUint32(off + 20, true);
      const nlen = dv.getUint16(off + 28, true), elen = dv.getUint16(off + 30, true), clen = dv.getUint16(off + 32, true);
      const lho = dv.getUint32(off + 42, true);
      const name = td.decode(u8.subarray(off + 46, off + 46 + nlen));
      entries.set(name, { method, csize, lho });
      lower.set(name.toLowerCase(), name);
      off += 46 + nlen + elen + clen;
    }
    const find = (name) => {
      if (entries.has(name)) return name;
      try { const d = decodeURIComponent(name); if (entries.has(d)) return d; } catch (e) {}
      return lower.get(name.toLowerCase()) || null;
    };
    const cache = new Map();
    async function bytes(name) {
      const key = find(name);
      if (!key) throw new Error('EPUB 內找不到檔案：' + name);
      if (cache.has(key)) return cache.get(key);
      const e = entries.get(key);
      const start = e.lho + 30 + dv.getUint16(e.lho + 26, true) + dv.getUint16(e.lho + 28, true);
      const raw = u8.slice(start, start + e.csize);
      let out;
      if (e.method === 0) out = raw;
      else if (e.method === 8) {
        if (typeof DecompressionStream === 'undefined') throw new Error('此瀏覽器不支援解壓縮（需 Chrome/Edge 80+ 或 Safari 16.4+）');
        const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        out = new Uint8Array(await new Response(stream).arrayBuffer());
      } else throw new Error('不支援的壓縮方式：' + e.method);
      cache.set(key, out);
      return out;
    }
    return {
      names: [...entries.keys()],
      has: (n) => !!find(n),
      bytes,
      text: async (n) => new TextDecoder('utf-8').decode(await bytes(n)),
    };
  };
})();
