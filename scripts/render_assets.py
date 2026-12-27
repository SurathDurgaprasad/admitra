#!/usr/bin/env python3
"""Render an AdMitra ad pack to PNG posters and a short MP4 promo.

    python3 scripts/render_assets.py sample-pack/kesari-kunda-pack.json sample-pack/

Needs Pillow built with libraqm (for Telugu shaping) and ffmpeg for the video.
Outputs: poster-1080x1350.png, whatsapp-status-1080x1920.png, promo-15s.mp4
"""
import json
import math
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, features

ROOT = Path(__file__).resolve().parent.parent
FONTS = ROOT / "poster" / "fonts"

HALDI = (244, 180, 0)
INK = (32, 22, 15)
KUMKUM = (181, 23, 47)
PEACOCK = (13, 92, 99)
CLAY = (150, 70, 38)
RICE = (255, 244, 214)
WHITE = (255, 255, 255)

if not features.check("raqm"):
    sys.exit("Pillow needs libraqm for Telugu text shaping (features.check('raqm') is False).")


def display(size, weight="ExtraBold"):
    f = ImageFont.truetype(str(FONTS / "BalooTammudu2[wght].ttf"), size, layout_engine=ImageFont.Layout.RAQM)
    f.set_variation_by_name(weight)
    return f


def body(size, weight="SemiBold"):
    return ImageFont.truetype(str(FONTS / f"HindGuntur-{weight}.ttf"), size, layout_engine=ImageFont.Layout.RAQM)


def wrap(draw, text, font, width):
    """Greedy word wrap that keeps Telugu clusters intact (splits on spaces only)."""
    lines, line = [], ""
    for word in text.split():
        trial = f"{line} {word}".strip()
        if draw.textlength(trial, font=font) <= width or not line:
            line = trial
        else:
            lines.append(line)
            line = word
    if line:
        lines.append(line)
    return lines


def text_block(draw, xy, text, font, fill, width, gap=1.12, anchor="la"):
    x, y = xy
    # Baloo's ascent is very tall, so step by the em size, not the font metrics.
    step = int(font.size * 1.3 * gap)
    for ln in wrap(draw, text, font, width):
        draw.text((x, y), ln, font=font, fill=fill, anchor=anchor)
        y += step
    return y


def handi(draw, cx, cy, r, steam_phase=0.0):
    """Original flat illustration of a clay biryani pot with rice and steam."""
    # steam
    for i, dx in enumerate((-0.35, 0, 0.35)):
        pts = []
        for t in range(0, 41):
            yy = cy - r * 1.05 - t * r * 0.022
            xx = cx + dx * r + math.sin(t / 6 + steam_phase + i) * r * 0.07
            pts.append((xx, yy))
        draw.line(pts, fill=WHITE, width=max(6, int(r * 0.06)), joint="curve")
    # rice dome
    draw.ellipse((cx - r * 0.78, cy - r * 1.1, cx + r * 0.78, cy - r * 0.35), fill=RICE, outline=INK, width=8)
    for k in range(14):
        a = k * 0.45
        gx = cx + math.cos(a * 2.1) * r * 0.45
        gy = cy - r * 0.78 + math.sin(a * 1.7) * r * 0.16
        draw.ellipse((gx - 9, gy - 4, gx + 9, gy + 4), fill=(236, 160, 40) if k % 3 else WHITE)
    # pot body
    draw.ellipse((cx - r, cy - r * 0.62, cx + r, cy + r * 0.95), fill=CLAY, outline=INK, width=10)
    # rim
    draw.rounded_rectangle((cx - r * 0.86, cy - r * 0.66, cx + r * 0.86, cy - r * 0.42), radius=int(r * 0.1), fill=(120, 52, 28), outline=INK, width=8)
    # painted band
    draw.arc((cx - r * 0.92, cy - r * 0.2, cx + r * 0.92, cy + r * 0.62), 200, 340, fill=HALDI, width=14)
    for k in range(5):
        a = math.radians(212 + k * 29)
        dx, dy = math.cos(a) * r * 0.92, math.sin(a) * r * 0.41
        draw.ellipse((cx + dx - 10, cy + r * 0.21 + dy - 10, cx + dx + 10, cy + r * 0.21 + dy + 10), fill=WHITE)


def price_badge(draw, cx, cy, r, price, mrp):
    draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=KUMKUM, outline=INK, width=10)
    if mrp:
        f = body(int(r * 0.28), "SemiBold")
        t = f"₹{mrp}"
        w = draw.textlength(t, font=f)
        draw.text((cx, cy - r * 0.42), t, font=f, fill=RICE, anchor="mm")
        draw.line((cx - w / 2 - 4, cy - r * 0.42, cx + w / 2 + 4, cy - r * 0.42), fill=RICE, width=5)
    draw.text((cx, cy + r * 0.12), f"₹{price}", font=display(int(r * 0.62)), fill=WHITE, anchor="mm")
    draw.text((cx, cy + r * 0.6), "మాత్రమే", font=body(int(r * 0.22), "Bold"), fill=RICE, anchor="mm")


def poster(pack, brief, w=1080, h=1350, status_line=None):
    p = pack["poster"]
    img = Image.new("RGB", (w, h), HALDI)
    d = ImageDraw.Draw(img)
    pad = 64
    top = 0
    if status_line:
        d.rectangle((0, 0, w, 300), fill=PEACOCK)
        text_block(d, (pad, 70), status_line, display(64, "Bold"), WHITE, w - pad * 2)
        top = 300
    # brand strip
    d.rectangle((0, top, w, top + 120), fill=INK)
    d.text((pad, top + 62), brief.get("business_te") or brief["business"], font=display(52, "Bold"), fill=HALDI, anchor="lm")
    loc = ", ".join(x for x in (brief.get("area"), brief.get("city")) if x)
    d.text((w - pad, top + 62), loc, font=body(30, "SemiBold"), fill=RICE, anchor="rm")
    # headline
    y = text_block(d, (pad, top + 150), p["headline_te"], display(124), INK, w - pad * 2, gap=0.92)
    # ribbon
    y += 34
    tall = h > 1500
    rib = display(56, "Bold")
    rw = d.textlength(p["subline_te"], font=rib) + 80
    d.polygon([(pad - 20, y), (pad + rw, y), (pad + rw - 30, y + 50), (pad + rw, y + 100), (pad - 20, y + 100)], fill=KUMKUM)
    d.text((pad + 20, y + 54), p["subline_te"], font=rib, fill=WHITE, anchor="lm")
    y += 150
    # pot + badge on the right, items on the left
    footer_h = 230
    art_cy = y + (h - footer_h - y) * 0.55
    handi(d, w * 0.72, art_cy + 30, 250 if tall else 190)
    iy = y
    for item in p["items_te"]:
        d.ellipse((pad, iy + 22, pad + 20, iy + 42), fill=KUMKUM)
        iy = text_block(d, (pad + 36, iy), item, body(52 if tall else 42, "Bold"), INK, w * 0.5 - pad) + 4
    by = max(iy + 150, h - footer_h - (175 if tall else 135))
    price_badge(d, pad + (150 if tall else 120), by, 145 if tall else 118, p["price"], p.get("mrp"))
    # footer
    d.rectangle((0, h - footer_h, w, h), fill=PEACOCK)
    fy = text_block(d, (pad, h - footer_h + 34), p["when_te"], body(36, "SemiBold"), RICE, w - pad * 2)
    text_block(d, (pad, fy + 8), p["cta_te"], display(50, "Bold"), WHITE, w - pad * 2)
    return img


def render_video(pack, brief, out_mp4, fps=30):
    """15 second 1080x1920 promo: five dialogue cards, then the poster as end card."""
    if not shutil.which("ffmpeg"):
        print("ffmpeg not found, skipping video")
        return
    W, H = 1080, 1920
    scenes = pack["script"]["scenes"]
    picks = [scenes[0], scenes[1], scenes[2], scenes[3], scenes[5]]
    bgs = [HALDI, PEACOCK, KUMKUM, PEACOCK, HALDI]
    inks = [INK, WHITE, WHITE, WHITE, INK]
    card_s, end_s = 2.2, 4.0
    end_card = poster(pack, brief, W, H, status_line=pack["concept"]["title_te"])
    with tempfile.TemporaryDirectory() as tmp:
        n = 0
        for i, sc in enumerate(picks):
            base = Image.new("RGB", (W, H), bgs[i])
            frames = int(card_s * fps)
            for f in range(frames):
                t = f / frames
                img = base.copy()
                d = ImageDraw.Draw(img)
                ease = 1 - (1 - min(1, t * 3)) ** 3
                off = int((1 - ease) * 80)
                d.text((80, 360 + off), sc["speaker"], font=body(54, "Bold"), fill=inks[i])
                y = text_block(d, (80, 470 + off), sc["line_te"], display(108), inks[i], W - 160, gap=1.0)
                text_block(d, (80, y + 40 + off), sc["line_en"], body(42, "Regular"), inks[i], W - 160)
                if i == 0 or i == 4:
                    handi(d, W / 2, 1500, 230, steam_phase=t * 6)
                d.rectangle((0, H - 18, int(W * ((n + 1) / (len(picks) * frames + end_s * fps))), H), fill=inks[i])
                img.save(f"{tmp}/f{n:05d}.png")
                n += 1
        for f in range(int(end_s * fps)):
            end_card.save(f"{tmp}/f{n:05d}.png")
            n += 1
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(fps), "-i", f"{tmp}/f%05d.png",
                        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "26", "-preset", "medium", "-movflags", "+faststart", str(out_mp4)], check=True)


def main():
    src, out = Path(sys.argv[1]), Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    data = json.loads(src.read_text(encoding="utf-8"))
    pack, brief = data["pack"], data["brief"]
    poster(pack, brief).save(out / "poster-1080x1350.png", optimize=True)
    status = pack["whatsapp_status"][0]["line_te"].replace("🤔", "").strip()
    poster(pack, brief, 1080, 1920, status_line=status).save(out / "whatsapp-status-1080x1920.png", optimize=True)
    if "--no-video" not in sys.argv:
        render_video(pack, brief, out / "promo-15s.mp4")
    print("wrote", ", ".join(sorted(p.name for p in out.iterdir() if p.suffix in {".png", ".mp4"})))


if __name__ == "__main__":
    main()
