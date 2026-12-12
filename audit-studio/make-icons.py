#!/usr/bin/env python3
"""Audit Studio 아이콘 — 딥블랙 + 에메랄드 그린 방패·체크 마크.

390px 홈 화면에서도 형태가 남도록 굵은 선과 큰 면만 씁니다.
512 → 192 → 180 순으로 LANCZOS 축소.
"""
from PIL import Image, ImageDraw
import os

OUT = os.path.dirname(os.path.abspath(__file__))
S = 2048
BG = (11, 13, 14)
GREEN = (52, 224, 161)
GREEN_SOFT = (16, 185, 129)
INK = (242, 240, 233)


def build():
    img = Image.new("RGB", (S, S), BG)
    d = ImageDraw.Draw(img, "RGBA")

    # 우상단 그린 글로우
    glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    cx, cy, r = int(S * 0.78), int(S * 0.14), int(S * 0.58)
    for i in range(90):
        t = i / 90
        rr = int(r * (1 - t * 0.92))
        a = int(44 * (t ** 0.55))
        gd.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=GREEN_SOFT + (a,))
    img = Image.alpha_composite(img.convert("RGBA"), glow).convert("RGB")
    d = ImageDraw.Draw(img, "RGBA")

    # 라운드 프레임
    inset = int(S * 0.055)
    d.rounded_rectangle([inset, inset, S - inset, S - inset], radius=int(S * 0.19),
                        outline=(52, 224, 161, 90), width=int(S * 0.0055))

    # 방패 실루엣 (위는 평평, 아래는 뾰족)
    lx, rx = int(S * 0.255), int(S * 0.745)
    top, shoulder, tip = int(S * 0.235), int(S * 0.63), int(S * 0.815)
    notch = int(S * 0.055)
    shield = [
        (lx, top),
        (S // 2, top - notch),
        (rx, top),
        (rx, shoulder),
        (S // 2, tip),
        (lx, shoulder),
    ]
    d.polygon(shield, fill=(16, 185, 129, 46))
    d.line(shield + [shield[0]], fill=GREEN, width=int(S * 0.019), joint="curve")

    # 체크 (굵게)
    w = int(S * 0.038)
    pts = [(int(S * 0.365), int(S * 0.50)),
           (int(S * 0.47), int(S * 0.60)),
           (int(S * 0.655), int(S * 0.385))]
    d.line(pts, fill=GREEN, width=w, joint="curve")

    # 하단 라벨 바 2줄 (보고서 라인 느낌)
    for k, (yy, ww) in enumerate(((0.885, 0.44), (0.925, 0.30))):
        x0 = int(S * (0.5 - ww / 2))
        x1 = int(S * (0.5 + ww / 2))
        d.rounded_rectangle([x0, int(S * yy) - int(S * 0.006), x1, int(S * yy) + int(S * 0.006)],
                            radius=int(S * 0.006), fill=INK + (215 if k == 0 else 130,))

    for size, name in ((512, "icon-512.png"), (192, "icon-192.png"), (180, "icon-180.png")):
        img.resize((size, size), Image.LANCZOS).save(os.path.join(OUT, name), optimize=True)
        print("wrote", name)


if __name__ == "__main__":
    build()
