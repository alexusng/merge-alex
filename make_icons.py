"""Generate home-screen icons. Usage: python3 make_icons.py [face.jpg]"""
import sys
from PIL import Image, ImageDraw

BG = (43, 29, 58)
FRUIT = (255, 148, 32)
RIM = (179, 90, 0)


def placeholder(size):
    img = Image.new("RGB", (size, size), (255, 217, 179))
    d = ImageDraw.Draw(img)
    s = size / 256
    for cx in (88, 168):
        d.ellipse([(cx - 16) * s, 96 * s, (cx + 16) * s, 128 * s], fill=BG)
    d.arc([80 * s, 92 * s, 176 * s, 188 * s], 36, 144, fill=BG, width=int(11 * s))
    return img


def face_image(path, size):
    if not path:
        return placeholder(size)
    img = Image.open(path).convert("RGB")
    side = min(img.size)
    left, top = (img.width - side) // 2, (img.height - side) // 2
    return img.crop((left, top, left + side, top + side)).resize((size, size), Image.LANCZOS)


def icon(size, face_path):
    big = size * 4
    out = Image.new("RGB", (big, big), BG)
    d = ImageDraw.Draw(out)
    r = int(big * 0.36)
    c = big // 2
    d.ellipse([c - r, c - r, c + r, c + r], fill=FRUIT, outline=RIM, width=big // 60)
    fr = int(r * 0.8)
    face = face_image(face_path, fr * 2)
    mask = Image.new("L", (fr * 2, fr * 2), 0)
    ImageDraw.Draw(mask).ellipse([0, 0, fr * 2, fr * 2], fill=255)
    out.paste(face, (c - fr, c - fr), mask)
    d.line([(c, c - r), (c + big // 40, c - r - big // 14)], fill=(107, 67, 32), width=big // 45)
    d.ellipse([c + big // 30, c - r - big // 11, c + big // 6, c - r - big // 30], fill=(79, 179, 72))
    return out.resize((size, size), Image.LANCZOS)


if __name__ == "__main__":
    src = sys.argv[1] if len(sys.argv) > 1 else None
    for name, size in (("icon-192.png", 192), ("icon-512.png", 512), ("apple-touch-icon.png", 180)):
        icon(size, src).save(f"icons/{name}")
    print("icons written")
