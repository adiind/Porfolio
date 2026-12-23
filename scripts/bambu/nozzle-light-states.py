"""Two more states of Adi's own photograph of a nozzle light (05-nozzle-light.jpg): the light off, and the light green.

Only the lit parts change (the rope, its glow on the wall, the lettering, the mouth, the reflection at the foot); every
other pixel is the photograph. Run: uv run --with numpy --with pillow --with scipy scripts/bambu/nozzle-light-states.py
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, gaussian_filter1d, binary_dilation

DIR = Path(__file__).resolve().parents[2] / 'public/images/flipbook/bambu'
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else DIR
P = np.asarray(Image.open(DIR / '05-nozzle-light.jpg').convert('RGB')).astype(float)
H, W, _ = P.shape
yy, xx = np.mgrid[0:H, 0:W].astype(float)
r, g, b = P[..., 0], P[..., 1], P[..., 2]
low = np.minimum(g, b)
excess = r - low
FOOT = 1083                                   # the top of the machine under the light

foot_y = FOOT + np.where(xx < 238, ((238 - xx) / 34) ** 2 * 37, (xx - 238) * 0.045)   # its rounded left corner, and its slope

# the rope: its left and right edge down the picture
ys = [690, 720, 770, 820, 870, 920, 960, 1000, FOOT]
left = np.interp(np.arange(H), ys, [312, 309, 303, 298, 294, 293, 295, 296, 297])
right = np.interp(np.arange(H), ys, [338, 334, 327, 322, 319, 318, 320, 322, 324])
L, R = left[:, None], right[:, None]
step = lambda a, lo, hi: np.clip((a - lo) / (hi - lo), 0, 1)
rope = step(xx, L - 1.5, L + 1.5) * step(-xx, -R - 1.5, -R + 1.5) * step(yy, 688, 700) * step(-yy, -FOOT - 1, -FOOT + 2)

# ---- the wall with no light on it: each row carried across from the unlit wall either side
smooth = gaussian_filter(P, (9, 6, 0))
x0 = np.interp(np.arange(H), [690, 900, 1000, FOOT], [205, 120, 70, 50]).astype(int)
x1 = np.interp(np.arange(H), [690, 900, 1000, FOOT], [430, 540, 590, 610]).astype(int)
rows = np.arange(H)
c0 = gaussian_filter1d(smooth[rows, x0], 12, axis=0)[:, None]
c1 = gaussian_filter1d(smooth[rows, x1], 12, axis=0)[:, None]
t = np.clip((xx - x0[:, None]) / (x1 - x0)[:, None], 0, 1)[..., None]
wall = c0 * (1 - t) + c1 * t
wall = wall.mean(2, keepdims=True) * 0.8 + wall * 0.2 + np.array([-1.5, 0, 2.5])
grain = (P - gaussian_filter(P, (1.6, 1.6, 0)))[560:690, 40:180].mean(2)
wall += np.tile(grain, (H // 130 + 1, W // 140 + 1))[:H, :W, None]
inside = step(xx, x0[:, None], x0[:, None] + 60) * step(-xx, -x1[:, None], -x1[:, None] + 60)
glow = inside * step(yy, 672, 712) * step(-yy, -foot_y - 0.5, -foot_y + 1.5)

OFF = P.copy()
block = (yy < 716) & (xx > 296) & (xx < 400) & (yy > 640)      # the grey block's lower end keeps its shape
neutral = np.stack([low * 1.02, low, low * 1.0], -1)
m = (glow * ~block)[..., None]
OFF = OFF * (1 - m) + wall * m

# ---- the rope, unlit: a grey sleeve, its weave taken from where the photograph shows it
u = np.clip((xx - L) / (R - L), 0, 1)
round_ = 0.62 + 0.5 * np.sqrt(np.clip(1 - (2 * u - 0.86) ** 2, 0, 1))
lum = P.mean(2)
weave = (lum - gaussian_filter(lum, 5))
strip = np.zeros((96, 32))
for i in range(96):
    y = 742 + i
    strip[i] = np.interp(np.linspace(left[y], right[y], 32), np.arange(W), weave[y])
strip = np.concatenate([strip, strip[::-1]])
tex = strip[(yy.astype(int) - 700) % 192, np.clip((u * 31).astype(int), 0, 31)]
shade = np.interp(yy, [690, 730, FOOT], [70, 104, 112]) * round_ + tex * 0.45
sleeve = np.stack([shade * 1.0, shade * 0.99, shade * 0.98], -1)
OFF = OFF * (1 - rope[..., None]) + sleeve * rope[..., None]

# ---- everything else the light touches: the mouth, the hook, the reflection at the foot
touched = gaussian_filter(((excess > 14) & ((block & (rope < 0.5)) | (yy >= foot_y) | ((yy > 560) & (yy < 660) & (xx > 480)))).astype(float), 1.2)[..., None]
OFF = OFF * (1 - touched) + neutral * touched
foot = ((yy >= FOOT) & (xx > 270) & (xx < 345)) * 1.0
foot = gaussian_filter(foot, (0.5, 5))[..., None] * step(yy, FOOT - 1, FOOT + 1)[..., None]
OFF = OFF * (1 - foot) + np.minimum(OFF, 62) * foot

# ---- the lettering, unlit
head = (yy > 330) & (yy < 520) & (xx > 430) & (xx < 570)
letters = gaussian_filter(binary_dilation(head & (excess > 42), iterations=2).astype(float), 0.9)[..., None]
OFF = OFF * (1 - letters) + (np.array([58, 50, 49]) * (0.6 + 0.4 * np.clip(r / 255, 0, 1))[..., None]) * letters + 0

# ---- green: the same light, its red moved to green (greys stay grey)
near = gaussian_filter((((yy > 640) & (xx > 60) & (xx < 640)) | head | ((yy > 560) & (xx > 480) & (xx < 620))).astype(float), 14)
k = near[..., None]
lit = np.clip(excess, 0, None)
swap = np.stack([r - lit * 1.22, g + (r - g) * 0.84 * (lit > 0), b + lit * 0.2], -1)
GREEN = P * (1 - k) + swap * k

for name, a in (('05-nozzle-light-off', OFF), ('05-nozzle-light-green', GREEN)):
    Image.fromarray(np.clip(a, 0, 255).astype('uint8')).save(OUT / f'{name}.jpg', quality=86, optimize=True, progressive=True)
