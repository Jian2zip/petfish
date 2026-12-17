"""產生 PWA／主畫面圖示：白底方塊＋放大的四色「J」。
用法：python3 tools/make_icons.py   （需要 Pillow；輸出到 icons/）

J 的幾何以 512 × 512 座標系定義（與設計稿相同比例），再依各圖示的比例放大，
讓字形佔滿方塊的大部分面積（約為方塊高度的 62%），接近系統內建 App 圖示的視覺比例。
"""
import math
import os

from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'icons')
os.makedirs(OUT, exist_ok=True)

BLUE, RED, YELLOW, GREEN = (66, 133, 244), (234, 67, 53), (251, 188, 4), (52, 168, 83)
WHITE = (255, 255, 255)
SS = 4  # 超取樣倍率，縮小後邊緣較平滑

# 設計稿中 J 的幾何（512 座標系）
BAR = (158, 128, 376, 180)          # 藍色橫槓（圓角矩形）
STEM_X, STEM_TOP, STEM_END = 303, 154, 302   # 紅色直桿中心線 x、頂端、底端圓心 y
ARC_C, ARC_R, ARC_W = (229, 302), 74, 52     # 底部弧線：圓心、中線半徑、線寬
GLYPH_CENTER = (255, 265)           # 字形外框中心（原稿）
OPTICAL = (6, 5)                    # 視覺置中補償（512 座標系）：J 的鉤向左伸出、重量在右上，整體右移、略下移


def draw_icon(size, scale, tile='round'):
    """size：輸出邊長；scale：J 相對原稿的放大倍率；tile：'round' 圓角白底、'full' 滿版白底。"""
    s = size * SS
    k = s / 512.0

    def T(x, y):  # 原稿座標 → 畫布座標（字形置中並放大）
        return ((256 + OPTICAL[0] + (x - GLYPH_CENTER[0]) * scale) * k, (256 + OPTICAL[1] + (y - GLYPH_CENTER[1]) * scale) * k)

    def L(v):  # 長度換算
        return v * scale * k

    img = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if tile == 'full':
        d.rectangle((0, 0, s, s), fill=WHITE + (255,))
    else:
        d.rounded_rectangle((0, 0, s - 1, s - 1), radius=s * 0.225, fill=WHITE + (255,))

    def circle(cx, cy, r, col):
        x, y = T(cx, cy)
        d.ellipse((x - L(r), y - L(r), x + L(r), y + L(r)), fill=col)

    def ring(a0, a1, col):
        cx, cy = ARC_C
        ro, ri = ARC_R + ARC_W / 2, ARC_R - ARC_W / 2
        n = 90
        angs = [math.radians(a0 + (a1 - a0) * i / n) for i in range(n + 1)]
        outer = [T(cx + ro * math.cos(a), cy + ro * math.sin(a)) for a in angs]
        inner = [T(cx + ri * math.cos(a), cy + ri * math.sin(a)) for a in reversed(angs)]
        d.polygon(outer + inner, fill=col)

    def arc_point(a):
        cx, cy = ARC_C
        return cx + ARC_R * math.cos(math.radians(a)), cy + ARC_R * math.sin(math.radians(a))

    # 黃：右下四分之一弧（0°→90°，90° 為正下方）
    ring(0, 90, YELLOW)
    # 綠：左下四分之一弧（90°→180°），兩端圓頭
    ring(90, 180, GREEN)
    for a in (90, 180):
        circle(*arc_point(a), ARC_W / 2, GREEN)
    # 紅：直桿，底端圓頭，疊在黃弧上方
    x0, y0 = T(STEM_X - ARC_W / 2, STEM_TOP)
    x1, y1 = T(STEM_X + ARC_W / 2, STEM_END)
    d.rectangle((x0, y0, x1, y1), fill=RED)
    circle(STEM_X, STEM_END, ARC_W / 2, RED)
    # 藍：橫槓
    bx0, by0 = T(BAR[0], BAR[1])
    bx1, by1 = T(BAR[2], BAR[3])
    d.rounded_rectangle((bx0, by0, bx1, by1), radius=L((BAR[3] - BAR[1]) / 2), fill=BLUE)

    return img.resize((size, size), Image.LANCZOS)


# (檔名, 邊長, J 放大倍率, 底板)
# any 圖示：J 約佔方塊高度 62%；maskable 需留安全區（圓形遮罩 80%），倍率較小；
# apple-touch-icon 由 iOS 自行套圓角，使用滿版不透明白底。
ICONS = [
    ('icon-192.png', 192, 1.15, 'round'),
    ('icon-512.png', 512, 1.15, 'round'),
    ('icon-maskable-512.png', 512, 0.98, 'full'),
    ('apple-touch-icon.png', 180, 1.15, 'full'),
]

if __name__ == '__main__':
    for name, size, scale, tile in ICONS:
        draw_icon(size, scale, tile).save(os.path.join(OUT, name), optimize=True)
        print('wrote', name)
