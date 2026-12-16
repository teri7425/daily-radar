#!/usr/bin/env python3
"""Economy & Insight Brief 아이콘 — 맥킨지 블랙&그린, 에메랄드 파형(브리핑·차트) 심볼.

    python3 make-icons.py
"""
from PIL import Image, ImageDraw

BG = (11, 20, 26, 255)        # #0B141A
GREEN = (52, 224, 161, 255)   # #34E0A1
GREEN_DIM = (52, 224, 161, 150)
EDGE = (52, 224, 161, 105)

S = 1024

# 파형(이퀄라이저) — 가운데가 가장 높은 대칭 막대
HEIGHTS = [0.19, 0.31, 0.45, 0.60, 0.45, 0.31, 0.19]
BAR_W = 0.055
GAP = 0.037


def glyph(d, w, h):
    n = len(HEIGHTS)
    total = n * BAR_W + (n - 1) * GAP
    x = (1 - total) / 2 * w
    cy = h * 0.5
    for i, hh in enumerate(HEIGHTS):
        bw = BAR_W * w
        bh = hh * h
        top = cy - bh / 2
        col = GREEN if i in (2, 3, 4) else GREEN_DIM
        d.rounded_rectangle([x, top, x + bw, top + bh], radius=bw / 2, fill=col)
        x += bw + GAP * w


def build(size, out, inset=1.0):
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    r = int(S * 0.235)
    d.rounded_rectangle([0, 0, S - 1, S - 1], radius=r, fill=BG)
    d.rounded_rectangle([2, 2, S - 3, S - 3], radius=r, outline=EDGE, width=max(2, int(S * 0.006)))
    glyph(d, S, S)
    img = img.resize((size, size), Image.LANCZOS)
    img.save(out, optimize=True)
    print("wrote", out, size)


if __name__ == "__main__":
    build(180, "icon-180.png")
    build(192, "icon-192.png")
    build(512, "icon-512.png")
