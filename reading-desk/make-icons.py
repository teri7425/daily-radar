#!/usr/bin/env python3
"""Growth & Reading Desk 아이콘 생성 — 맥킨지 블랙&그린, 열린 책 한 획.

    python3 make-icons.py
"""
from PIL import Image, ImageDraw

BG = (11, 20, 26, 255)        # #0B141A
DEEP = (7, 16, 21, 255)       # #071015
GREEN = (52, 224, 161, 255)   # #34E0A1
EDGE = (52, 224, 161, 110)

S = 1024  # 작업 해상도


def qbez(p0, p1, p2, steps=26):
    """이차 베지어 — 페이지 곡선용."""
    pts = []
    for i in range(steps + 1):
        t = i / steps
        x = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t ** 2 * p2[0]
        y = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t ** 2 * p2[1]
        pts.append((x, y))
    return pts


def glyph(draw, w, h, scale):
    """열린 책 두 쪽 — 책등 한 줄, 좌우 페이지는 위·아래가 곡선."""
    cx = w / 2
    ox_top = 0.250 * w          # 바깥 위 ( pages fan out )
    ox_bot = 0.205 * w          # 바깥 아래 ( 살짝 안으로 )
    sy = 0.335 * h              # 책등 위
    by = 0.700 * h              # 책등 아래
    oy_top = 0.398 * h          # 바깥 위
    oy_bot = 0.642 * h          # 바깥 아래
    lw = max(1, int(0.0185 * w * scale))

    draw.line([(cx, sy), (cx, by)], fill=GREEN, width=lw)

    for sign in (-1, 1):
        x_top = cx + sign * (cx - ox_top)
        x_bot = cx + sign * (cx - ox_bot)
        # 위쪽 페이지 선: 책등 → 바깥으로살짝 내려가는 곡선
        top = qbez((cx, sy), (cx + sign * 0.20 * w, sy - 0.030 * h), (x_top, oy_top))
        # 바깥 모서리 (살짝 안으로 기우는 선)
        side = [(x_top, oy_top), (x_bot, oy_bot)]
        # 아래쪽 페이지 선: 바깥 → 책등으로 올라오는 곡선
        bot = qbez((x_bot, oy_bot), (cx + sign * 0.15 * w, by + 0.004 * h), (cx, by))
        draw.line(top + side + bot, fill=GREEN, width=lw, joint="curve")

    # 페이지 위 짧은 획 두 개
    for sign in (-1, 1):
        draw.line([(cx + sign * 0.055 * w, 0.470 * h), (cx + sign * 0.130 * w, 0.483 * h)],
                  fill=GREEN, width=max(1, int(lw * 0.55)))


def build(size, out, scale_ratio=1.0):
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    r = int(S * 0.235)
    d.rounded_rectangle([0, 0, S - 1, S - 1], radius=r, fill=BG)
    d.rounded_rectangle([2, 2, S - 3, S - 3], radius=r, outline=EDGE, width=max(2, int(S * 0.006)))
    glyph(d, S, S, scale_ratio)
    img = img.resize((size, size), Image.LANCZOS)
    img.save(out, optimize=True)
    print("wrote", out, size)


if __name__ == "__main__":
    build(180, "icon-180.png", 1.06)
    build(192, "icon-192.png", 1.03)
    build(512, "icon-512.png", 1.0)
