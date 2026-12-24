"""Draws every Music Max brand image from one definition. Run: python brand/logo.py"""
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import os
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
PAL = ['#ff4d6d', '#ffb02e', '#3ddc97', '#3d8bff', '#b45cff']
hexrgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float) / 255
# Five bars: x centre, top, bottom, on a 0-1 square. Outer bars are the legs of the M,
# the inner ones follow its V, and together they read as an equalizer.
BARS = [(-.260, -.225, .225), (-.130, -.160, .085), (0, -.055, .175), (.130, -.160, .085), (.260, -.225, .225)]
WIDTH = .098

def bars(size, scale=1.0, ss=4, color=(255, 255, 255)):
    n = size * ss; im = Image.new('L', (n, n), 0); d = ImageDraw.Draw(im); w = WIDTH * scale * n / 2
    for x, a, b in BARS:
        cx = n * (.5 + x * scale); d.rounded_rectangle([cx - w, n * (.5 + a * scale), cx + w, n * (.5 + b * scale)], w, fill=255)
    m = im.resize((size, size), Image.LANCZOS); out = Image.new('RGBA', (size, size), color + (0,)); out.putalpha(m); return out

def wave(w, h, cx=.36, cy=1.12, r=.80, unit=None, fall=.62):
    """The app's song-change wave, caught as it crosses a dark screen."""
    u = unit or min(w, h); y, x = np.mgrid[0:h, 0:w]; px = (x - w * cx) / u; py = (y - h * cy) / u
    mx = px * .66; l = np.hypot(np.maximum(np.abs(mx) - .05, 0), py); d = l - r + .035 * np.sin(px * 5 + 1.2) + .015 * np.sin(px * 11)
    lead = np.clip(1 - np.maximum(d, 0) / .20, 0, 1) ** 3.2
    tail = np.clip(1 - np.maximum(-d, 0) / fall, 0, 1) ** 1.7; band = np.where(d >= 0, lead, tail) * .96
    t = (.10 + px * .62 + d * .55) % 1 * 5; i = t.astype(int) % 5; f = (t % 1)[..., None]; f = f * f * (3 - 2 * f)
    P = np.array([hexrgb(c) for c in PAL]) ** 2.2; col = P[i] * (1 - f) + P[(i + 1) % 5] * f
    core = np.exp(-((d + .015) / .045) ** 2)[..., None] * .55; col = col * (1 - core) + core
    base = np.array([.0052, .0042, .0088]); out = base * (1 - band[..., None]) + col * band[..., None]
    out = np.clip(out, 0, 1) ** (1 / 2.2) * 255 + np.random.default_rng(1).uniform(-.5, .5, (h, w, 1)); return Image.fromarray(np.clip(out, 0, 255).astype('uint8')).convert('RGBA')

def soft_shadow(size, scale):
    from PIL import ImageFilter
    m = bars(size, scale).getchannel('A').filter(ImageFilter.GaussianBlur(size * .03)); s = Image.new('RGBA', (size, size), (4, 2, 12, 0)); s.putalpha(m.point(lambda v: int(v * .55))); return s

def icon(size, scale=1.0):
    im = wave(size, size, cx=.34, cy=1.42, r=.70, fall=.85); mark = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    for layer in (soft_shadow(size, scale), bars(size, scale)): mark.alpha_composite(layer)
    im.alpha_composite(mark.transform((size, size), Image.AFFINE, (1, 0, 0, 0, 1, size * .055))); return im

def main():
    A = os.path.join(ROOT, 'assets'); S = os.path.join(ROOT, 'store'); os.makedirs(S, exist_ok=True)
    icon(1024, 1.12).convert('RGB').save(f'{A}/icon.png'); icon(512, 1.12).convert('RGB').save(f'{S}/icon-512.png')
    # Adaptive layers are 108dp with only the middle 66dp guaranteed visible.
    k = .72; up = lambda m: m.transform((1024, 1024), Image.AFFINE, (1, 0, 0, 0, 1, 1024 * .035))
    fg = soft_shadow(1024, k); fg.alpha_composite(bars(1024, k)); up(fg).save(f'{A}/android-icon-foreground.png')
    big = wave(1024, 1024, cx=.38, cy=1.10, r=.46, unit=1024, fall=.60); big.convert('RGB').save(f'{A}/android-icon-background.png')
    up(bars(1024, k)).save(f'{A}/android-icon-monochrome.png'); bars(1024, .95).save(f'{A}/splash-icon.png'); icon(48, 1.12).convert('RGB').save(f'{A}/favicon.png')
    g = wave(1024, 500, cx=.30, cy=1.75, r=1.18, unit=500); f = ImageFont.truetype(os.path.join(ROOT, 'modules/music-session/android/src/main/assets/fonts/Tanker.ttf'), 150)
    m = bars(260, 1.25); g.alpha_composite(m, (92, 96)); d = ImageDraw.Draw(g); d.text((360, 128), 'MUSIC MAX', font=f, fill='white'); g.convert('RGB').save(f'{S}/feature-graphic.png')

if __name__ == '__main__': main()
