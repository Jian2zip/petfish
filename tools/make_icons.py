"""產生 PWA 圖示（無外部套件）：藍底圓角方塊＋白色翻開書本與一條串文線。
用法：py tools/make_icons.py  （輸出到 icons/）"""
import os, struct, zlib

OUT = os.path.join(os.path.dirname(__file__), '..', 'icons')
os.makedirs(OUT, exist_ok=True)

BLUE = (11, 87, 208)
WHITE = (255, 255, 255)
PALE = (194, 231, 255)


def draw(size, maskable=False):
    s = size
    px = [[None] * s for _ in range(s)]
    r = 0 if maskable else s * 0.22
    for y in range(s):
        for x in range(s):
            # 圓角方塊
            cx = min(max(x, r), s - 1 - r)
            cy = min(max(y, r), s - 1 - r)
            inside = (x - cx) ** 2 + (y - cy) ** 2 <= r * r if r else True
            px[y][x] = BLUE if inside else None
    k = s / 512.0
    pad = 0.12 if maskable else 0.0

    def P(v):
        return v * k * (1 - 2 * pad) + s * pad

    def rect(x0, y0, x1, y1, col):
        for y in range(int(P(y0)), int(P(y1))):
            for x in range(int(P(x0)), int(P(x1))):
                if 0 <= x < s and 0 <= y < s and px[y][x] is not None:
                    px[y][x] = col

    # 翻開的書：左右兩頁
    rect(104, 150, 246, 372, WHITE)
    rect(266, 150, 408, 372, WHITE)
    # 文字行
    for i in range(5):
        y = 190 + i * 34
        rect(130, y, 222, y + 12, PALE)
        rect(290, y, 382 - (40 if i == 4 else 0), y + 12, PALE)
    # 書脊下的串文線與節點
    rect(250, 372, 262, 420, WHITE)
    for yy in range(int(P(410)), int(P(446))):
        for xx in range(int(P(238)), int(P(274))):
            dx, dy = xx - P(256), yy - P(428)
            if dx * dx + dy * dy <= (18 * k * (1 - 2 * pad)) ** 2:
                px[yy][xx] = WHITE
    return px


def png(px, path):
    s = len(px)
    raw = bytearray()
    for row in px:
        raw.append(0)
        for c in row:
            raw += bytes(c + (255,)) if c else b'\x00\x00\x00\x00'

    def chunk(t, d):
        c = struct.pack('>I', len(d)) + t + d
        return c + struct.pack('>I', zlib.crc32(t + d) & 0xFFFFFFFF)

    data = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', s, s, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(bytes(raw), 9)) + chunk(b'IEND', b'')
    with open(path, 'wb') as f:
        f.write(data)


for size, name, mask in [(192, 'icon-192.png', False), (512, 'icon-512.png', False), (512, 'icon-maskable-512.png', True), (180, 'apple-touch-icon.png', True)]:
    png(draw(size, mask), os.path.join(OUT, name))
    print('wrote', name)
