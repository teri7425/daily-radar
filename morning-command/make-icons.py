#!/usr/bin/env python3
"""Morning Command 아이콘 생성 — 딥블랙 + 에메랄드 그린 '해 뜨는 수평선' 마크.

390px 모바일 홈 화면에서 작게 보여도 형태가 남도록 굵은 선과 큰 면만 씁니다.
512 → 192 → 180 순으로 LANCZOS 축소.
"""
from PIL import Image, ImageDraw
import math, os

OUT = os.path.dirname(os.path.abspath(__file__))
S = 2048          # 4x 슈퍼샘플링
BG = (11, 13, 14)
GREEN = (52, 224, 161)
GREEN_SOFT = (16, 185, 129)


def build():
    img = Image.new("RGB", (S, S), BG)
    d = ImageDraw.Draw(img, "RGBA")

    # 1) 우상단 그린 글로우
    glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    cx, cy, r = int(S * 0.74), int(S * 0.16), int(S * 0.62)
    steps = 90
    for i in range(steps):
        t = i / steps
        rr = int(r * (1 - t * 0.92))
        a = int(46 * (t ** 0.55))
        gd.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=GREEN_SOFT + (a,))
    img = Image.alpha_composite(img.convert("RGBA"), glow).convert("RGB")
    d = ImageDraw.Draw(img, "RGBA")

    # 2) 라운드 프레임
    inset = int(S * 0.055)
    d.rounded_rectangle([inset, inset, S - inset, S - inset], radius=int(S * 0.19),
                        outline=(52, 224, 161, 90), width=int(S * 0.0055))

    # 3) 수평선
    hy = int(S * 0.655)
    lx0, lx1 = int(S * 0.175), int(S * 0.825)
    d.rounded_rectangle([lx0, hy - int(S * 0.006), lx1, hy + int(S * 0.006)],
                        radius=int(S * 0.006), fill=(52, 224, 161, 150))

    # 4) 떠오르는 해 — 수평선 위 반원
    sr = int(S * 0.185)
    box = [S // 2 - sr, hy - sr, S // 2 + sr, hy + sr]
    d.pieslice(box, 180, 360, fill=GREEN)

    # 5) 빛줄기 5개 (해 위쪽으로)
    for ang in (-90, -58, -32, -122, -148):
        rad = math.radians(ang)
        r0, r1 = sr + int(S * 0.055), sr + int(S * 0.135)
        x0 = S // 2 + math.cos(rad) * r0
        y0 = hy + math.sin(rad) * r0
        x1 = S // 2 + math.cos(rad) * r1
        y1 = hy + math.sin(rad) * r1
        d.line([x0, y0, x1, y1], fill=GREEN, width=int(S * 0.017))

    # 6) 수평선 아래 — 커맨드 프롬프트 셰브론 두 개 (오프화이트)
    chev = (242, 240, 233, 235)
    w = int(S * 0.016)
    base_y = int(S * 0.795)
    for k, x in ((0, int(S * 0.395)), (1, int(S * 0.545))):
        d.line([x, base_y - int(S * 0.052), x + int(S * 0.052), base_y],
               fill=chev, width=w)
        d.line([x + int(S * 0.052), base_y, x, base_y + int(S * 0.052)],
               fill=chev, width=w)

    for size, name in ((512, "icon-512.png"), (192, "icon-192.png"), (180, "icon-180.png")):
        img.resize((size, size), Image.LANCZOS).save(os.path.join(OUT, name), optimize=True)
        print("wrote", name)


if __name__ == "__main__":
    build()
