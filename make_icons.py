"""產生 Jmail 的 PWA 圖示（無外部套件）：白底圓角方塊＋原創四色「J」。
用法：py tools/make_icons.py  （輸出到 icons/）"""
import math, os, struct, zlib

OUT = os.path.join(os.path.dirname(__file__), '..', 'icons')
os.makedirs(OUT, exist_ok=True)

WHITE = (255, 255, 255)
BLUE, RED, YELLOW, GREEN = (66, 133, 244), (234, 67, 53), (251, 188, 4), (52, 168, 83)
HALF = 3.5  # 筆畫寬 7（48 單位座標）


def seg_dist(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - ax - t * dx, py - ay - t * dy)


def arc_dist(px, py, cx, cy, r, a0, a1):
    ang = math.atan2(py - cy, px - cx)
    if ang < 0:
        ang += 2 * math.pi
    if a0 <= ang <= a1:
        return abs(math.hypot(px - cx, py - cy) - r)
    e0 = (cx + r * math.cos(a0), cy + r * math.sin(a0))
    e1 = (cx + r * math.cos(a1), cy + r * math.sin(a1))
    return min(math.hypot(px - e0[0], py - e0[1]), math.hypot(px - e1[0], py - e1[1]))


# 依繪製順序（後畫者在上）
SHAPES = [
    (YELLOW, lambda x, y: arc_dist(x, y, 21.5, 30, 10, 0, math.pi / 2)),
    (GREEN, lambda x, y: arc_dist(x, y, 21.5, 30, 10, math.pi / 2, math.pi)),
    (RED, lambda x, y: seg_dist(x, y, 31.5, 10, 31.5, 30)),
    (BLUE, lambda x, y: seg_dist(x, y, 15, 9.5, 38, 9.5)),
]


def draw(size, maskable=False):
    s = size
    r = 0 if maskable else s * 0.22
    mark = s * (0.56 if maskable else 0.68)  # J 的 48 單位方框在圖示中的邊長
    off = (s - mark) / 2
    px = []
    for y in range(s):
        row = []
        for x in range(s):
            cx = min(max(x + 0.5, r), s - r)
            cy = min(max(y + 0.5, r), s - r)
            inside = (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r if r else True
            if not inside:
                row.append(None)
                continue
            col = WHITE
            u = (x + 0.5 - off) / mark * 48 + 1.0  # 視覺置中微調
            v = (y + 0.5 - off) / mark * 48 - 0.5
            for c, f in SHAPES:
                dist = f(u, v)
                if dist <= HALF:
                    col = c
                elif dist <= HALF + 48 / mark:  # 邊緣抗鋸齒
                    a = (HALF + 48 / mark - dist) / (48 / mark)
                    col = tuple(round(col[k] * (1 - a) + c[k] * a) for k in range(3))
            row.append(col)
        px.append(row)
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
