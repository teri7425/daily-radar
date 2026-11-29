from PIL import Image, ImageDraw
import base64, io

S = 4
W = 180 * S

img = Image.new("RGBA", (W, W), (0, 0, 0, 0))
d = ImageDraw.Draw(img)

def rr(box, r, fill=None, outline=None, width=1):
    d.rounded_rectangle([c * S for c in box], radius=r * S, fill=fill, outline=outline, width=int(width * S))

# tile
rr((0, 0, 180, 180), 40, fill=(11, 13, 14, 255))
# inner hairline frame
rr((9, 9, 171, 171), 32, outline=(16, 185, 129, 90), width=1.6)
# soft green glow (top-right)
glow = Image.new("RGBA", (W, W), (0, 0, 0, 0))
gd = ImageDraw.Draw(glow)
gd.ellipse([100 * S, -50 * S, 240 * S, 90 * S], fill=(16, 185, 129, 46))
img = Image.alpha_composite(img, glow)
d = ImageDraw.Draw(img)

GREEN = (16, 185, 129, 255)
CREAM = (242, 240, 233, 255)

# check mark
d.line([(44 * S, 94 * S), (74 * S, 126 * S), (137 * S, 55 * S)], fill=GREEN, width=15 * S, joint="curve")
# round the ends
for (x, y) in [(44, 94), (137, 55)]:
    d.ellipse([(x - 7.5) * S, (y - 7.5) * S, (x + 7.5) * S, (y + 7.5) * S], fill=GREEN)
# bolt accent, small cream
bolt = [(121, 20), (103, 55), (116, 55), (109, 78), (130, 43), (117, 43)]
d.polygon([(x * S, y * S) for (x, y) in bolt], fill=CREAM)

img = img.resize((180, 180), Image.LANCZOS)
img.save("icon-180.png")
buf = io.BytesIO()
img.save(buf, format="PNG", optimize=True)
png_b64 = base64.b64encode(buf.getvalue()).decode()

svg = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180" width="180" height="180">
<defs>
<radialGradient id="gl" cx="0.78" cy="0.12" r="0.62">
<stop offset="0" stop-color="#10B981" stop-opacity="0.28"/>
<stop offset="1" stop-color="#10B981" stop-opacity="0"/>
</radialGradient>
</defs>
<rect width="180" height="180" rx="40" fill="#0B0D0E"/>
<rect width="180" height="180" rx="40" fill="url(#gl)"/>
<rect x="9" y="9" width="162" height="162" rx="32" fill="none" stroke="#10B981" stroke-opacity="0.35" stroke-width="1.6"/>
<path d="M44 94 L74 126 L137 55" fill="none" stroke="#10B981" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M121 20 L103 55 L116 55 L109 78 L130 43 L117 43 Z" fill="#F2F0E9"/>
</svg>'''
svg_b64 = base64.b64encode(svg.encode()).decode()

html = open("index.html", encoding="utf-8").read()
html = html.replace("__ICON_SVG__", svg_b64).replace("__ICON_PNG__", png_b64)
open("index.html", "w", encoding="utf-8").write(html)
print("svg_b64", len(svg_b64), "png_b64", len(png_b64), "html", len(html))
