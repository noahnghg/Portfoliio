"""Turns the renders in /tmp/rm into the pictures and the plan the page uses, with what a lens adds: a little glow round lights and a trace of barrel distortion."""
import json, os, numpy as np
from PIL import Image, ImageFilter
from scipy.ndimage import map_coordinates
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); OUT = ROOT + '/public/room/'; K = .0035  # how far the corners of a square picture move


def bend(im):
    """Barrel distortion round the middle. Worked on with the alpha multiplied in, so that edges stay clean."""
    a = np.asarray(im.convert('RGBA'), np.float32) / 255; a[..., :3] *= a[..., 3:]; h, w = a.shape[:2]; y, x = np.mgrid[0:h, 0:w].astype(np.float32); u, v = (x - w / 2) / h, (y - h / 2) / h; f = 1 + K * (u * u + v * v) - K * (w / h / 2) ** 2
    b = np.stack([map_coordinates(a[..., c], [v * f * h + h / 2, u * f * h + w / 2], order=1, mode='nearest') for c in range(4)], -1); b[..., :3] /= np.maximum(b[..., 3:], 1e-4); return Image.fromarray((b.clip(0, 1) * 255 + .5).astype(np.uint8), 'RGBA')


def bent(p, aspect):
    """Where a point of the plan ends up after `bend`."""
    q = np.array((p[0], p[1] - .5)); g = q.copy()
    for _ in range(6): g = q / (1 + K * (g @ g) - K * (aspect / 2) ** 2)
    return [round(float(g[0]), 5), round(float(g[1] + .5), 5)]


def bloom(im, amount=.42):
    a = np.asarray(im.convert('RGB'), np.float32) / 255; hot = np.clip((a.max(-1, keepdims=True) - .72) / .28, 0, 1) * a; h = im.size[1]; g = Image.fromarray((hot * 255).astype(np.uint8)); s = g.resize((g.width // 4, g.height // 4), Image.BOX)
    for r, k in ((h / 700, .6), (h / 170, .4)): b = np.asarray(s.filter(ImageFilter.GaussianBlur(r)).resize(im.size, Image.BICUBIC), np.float32) / 255; a = 1 - (1 - a) * (1 - b * amount * k)
    return Image.fromarray((a.clip(0, 1) * 255 + .5).astype(np.uint8))


def mirrored(path, gain, most):
    """A reflection as a thin veil of light: its colour, as see-through as it is dark."""
    a = np.asarray(Image.open(path).convert('RGBA').filter(ImageFilter.GaussianBlur(2.2)), np.float32) / 255; c = a[..., :3]; top = c.max(-1, keepdims=True); return Image.fromarray((np.concatenate([c / np.maximum(top, .02), np.clip(top * gain - .012, 0, most) * a[..., 3:]], -1).clip(0, 1) * 255 + .5).astype(np.uint8), 'RGBA')


if __name__ == '__main__':
    plan = {}
    for l, h in (('wide', 1200), ('tall', 1240)):
        j = json.load(open(f'/tmp/rm/{l}.json')); aspect = j['view']['aspect']; size = (round(h * aspect), h); view = {k: v for k, v in j['view'].items() if k != 'aperture'}
        plan[l] = dict(**view, wall=j['wall'], screens={k: [bent(p, aspect) for p in q] for k, q in j['screens'].items()}); load = lambda k: Image.open(f'/tmp/rm/{l}-{k}.png').resize(size, Image.LANCZOS)
        bend(bloom(load('outside'))).convert('RGB').save(f'{OUT}{l}-outside.webp', quality=72, method=6)
        glass = mirrored(f'/tmp/rm/{l}-panes.png', .40, .20).resize(size, Image.LANCZOS); glass.alpha_composite(load('wall')); bend(glass).save(f'{OUT}{l}-wall.webp', quality=74, alpha_quality=70, method=6)
        bend(load('desk')).save(f'{OUT}{l}-desk.webp', quality=82, alpha_quality=90, method=6)
        bend(mirrored(f'/tmp/rm/{l}-shine.png', .28, .07).resize(size, Image.LANCZOS)).resize((size[0] // 2, h // 2), Image.LANCZOS).save(f'{OUT}{l}-shine.webp', quality=60, alpha_quality=80, method=6)
    Image.open('/tmp/rm/wide-gloves.png').resize((720, 800), Image.LANCZOS).save(OUT + 'gloves.webp', quality=86, method=6)
    json.dump(plan, open(ROOT + '/app/_components/room/plan.json', 'w'), separators=(',', ':'))
