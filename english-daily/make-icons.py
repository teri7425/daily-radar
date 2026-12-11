#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""English Daily Studio 아이콘 — 딥블랙 + 에메랄드 그린 '헤드폰 + 3문장 막대'.

390px 홈 화면에서 작게 보여도 형태가 남도록 굵은 선과 큰 면만 씁니다.
2048 → 512 → 192 → 180 순으로 LANCZOS 축소.
"""
from PIL import Image, ImageDraw
import os

OUT = os.path.dirname(os.path.abspath(__file__))
S = 2048
BG = (11, 13, 14)
GREEN = (52, 224, 161)
GREEN_SOFT = (16, 185, 129)
CREAM = (242, 240, 233)


def build():
    img = Image.new("RGB", (S, S), BG)
    d = ImageDraw.Draw(img, "RGBA")

    # 1) 우상단 그린 글로우
    glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    cx, cy, r = int(S * 0.76), int(S * 0.15), int(S * 0.6)
    for i in range(80):
        t = i / 80
        rr = int(r * (1 - t * 0.92))
        a = int(42 * (t ** 0.55))
        gd.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=GREEN_SOFT + (a,))
    img = Image.alpha_composite(img.convert("RGBA"), glow).convert("RGB")
    d = ImageDraw.Draw(img, "RGBA")

    # 2) 라운드 프레임
    inset = int(S * 0.055)
    d.rounded_rectangle([inset, inset, S - inset, S - inset], radius=int(S * 0.19),
                        outline=(52, 224, 161, 92), width=int(S * 0.0055))

    # 3) 헤드폰 밴드 (위쪽 반원 호)
    band_w = int(S * 0.052)
    band_r = int(S * 0.235)
    bx = S // 2
    by = int(S * 0.545)
    d.arc([bx - band_r, by - band_r, bx + band_r, by + band_r], 180, 360,
          fill=GREEN, width=band_w)

    # 4) 이어컵 두 개
    cup_w, cup_h = int(S * 0.115), int(S * 0.175)
    for sx in (-1, 1):
        x = bx + sx * band_r
        d.rounded_rectangle([x - cup_w // 2, by - int(S * 0.085), x + cup_w // 2, by + cup_h - int(S * 0.085)],
                            radius=int(S * 0.05), fill=GREEN)

    # 5) 아래 — 3문장 막대 (긴·짧은·중간)
    bars = [(0.40, 0.245), (0.30, 0.235), (0.23, 0.235)]
    y = int(S * 0.735)
    for wf, gap in bars:
        w = int(S * wf)
        x0 = bx - int(S * 0.245)
        d.rounded_rectangle([x0, y, x0 + w, y + int(S * 0.042)],
                            radius=int(S * 0.021), fill=CREAM + (235,))
        y += int(S * 0.042) + int(S * 0.030)

    for size, name in ((512, "icon-512.png"), (192, "icon-192.png"), (180, "icon-180.png")):
        img.resize((size, size), Image.LANCZOS).save(os.path.join(OUT, name), optimize=True)
        print("wrote", name)


if __name__ == "__main__":
    build()
