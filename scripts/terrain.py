"""Optional offline Stage 02 cache. Metres east and south in the region.js frame.
All elevations are illustrative relative to the existing streets (0 m).
Run from repo root with Python, Pillow, numpy and scipy. No network access.
"""
import gzip
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt, gaussian_filter

OUT = Path('dist/environment')
data = json.loads(Path('dist/region.js').read_text().split('=', 1)[1].rstrip(';\n'))
W, H = 3072, 4096
X, Z = -768, -2176
size = W + 1, H + 1
rng = np.random.default_rng(81241)


def pixels(path):
    return [(round(x-X), round(z-Z)) for x, z in path]


def mask(kind):
    im = Image.new('L', size)
    draw = ImageDraw.Draw(im)
    if kind == 'ocean':
        draw.polygon(pixels(data['coast'] + [[-4300, 3000], [-4300, -4600], [2400, -4600]]), 1)
    elif kind == 'plot':
        for p, *_ in data['houses']:
            draw.polygon(pixels(p), 1)
    elif kind == 'street':
        # Use the actual Stage 01 surface rings, including rounded path ends,
        # kerbs and medians. A centreline buffer misses some of these joins.
        roads = json.loads(gzip.decompress((OUT/'roads.bin').read_bytes()))
        for k, p, *holes in roads:
            if k == 5:
                continue
            for ring in [p, *holes]:
                line = pixels([(u/100, v/100) for u, v in ring])
                draw.line(line + line[:1], 1, width=2)
        for w, p, *_ in data['roads']:
            draw.line(pixels(p), 1, width=round(w + (3.2 if w >= 6 else 0)), joint='curve')
    else:
        for k, p in data['zones']:
            if k == kind:
                if k == 0:
                    draw.line(pixels(p), 1, width=9, joint='curve')
                else:
                    draw.polygon(pixels(p), 1)
    return np.asarray(im).astype(bool)


def distance(m):
    return distance_transform_edt(~m).astype('f')


def smooth(a, b, x):
    t = np.clip((x-a)/(b-a), 0, 1)
    return t*t*(3-2*t)


def noise(period):
    field = rng.random((H//period+2, W//period+2), dtype='f') * 2 - 1
    return np.asarray(Image.fromarray(field).resize(size, Image.Resampling.BICUBIC))


def wash(height, allowed):
    """Short runoff pass on exposed natural margins. No watershed prediction.
    Transport water downhill on four-neighbour cells. Carry sediment with it,
    pick up material under fast flow and deposit it as the flow slows.
    """
    result = np.zeros_like(height)
    for z in range(0, H, 256):
        for x in range(0, W, 256):
            if not allowed[z:z+256, x:x+256].any():
                continue
            i, j = max(0, z-12), max(0, x-12)
            area = np.s_[i:z+268, j:x+268]
            h, m = height[area], allowed[area].copy()
            m[[0, -1], :] = m[:, [0, -1]] = 0
            bed = h.copy()
            water, load = m*.012, m*0
            for _ in range(9):
                surface = bed+water
                flows = []
                for axis in (0, 1):
                    for step in (-1, 1):
                        slope = np.maximum(0, surface-np.roll(surface, step, axis))
                        flows.append((axis, step, slope*m))
                total = sum(q for _, _, q in flows)
                flux = np.minimum(water*.78, total*.35)
                exchange = (.65*flux*np.minimum(1, total*7)-load)*.37
                bed -= exchange
                load += exchange
                depth, sediment = water-flux, load*(1-flux/(water+1e-9))
                for axis, step, q in flows:
                    share = q/(total+1e-9)*flux
                    depth += np.roll(share, -step, axis)
                    sediment += np.roll(share*load/(water+1e-9), -step, axis)
                water, load = depth*.88*m, sediment*m
            local = np.s_[z-i:z-i+256, x-j:x-j+256]
            result[z:z+256, x:x+256] = ((bed-h+load)*m)[local]
    return np.clip(result, -.025, .025)


# Mapped masks stay fixed. Only material transitions and unbuilt relief vary.
ocean, sand, channels = mask('ocean'), mask(1), mask(0)
street, plot = distance(mask('street')), distance(mask('plot'))
coast = gaussian_filter(distance(ocean), 1.25)
beach = gaussian_filter(distance(~sand)-distance(sand), 2)
drain = gaussian_filter(distance(channels), 1)
print('Distance fields ready', flush=True)
large, medium, small, grain = (noise(n) for n in (57, 17, 5, 1))
var = .54*large + .32*medium + .14*small
# A broad beach profile gives way to a narrow, protected embankment at Campal.
sandy = smooth(-9, 10, beach)
safe = smooth(4, 13, street)*smooth(4, 10, plot)
shore = -1.20*(1-smooth(0, 10+sandy*(55+12*large), coast))
channel = -.36*(1-smooth(0, 8, drain))
base = np.minimum(shore, channel)*safe
natural = gaussian_filter((mask(4) | mask(5) | mask(6)).astype('f'), 2)
dune = smooth(15, 48, coast)*smooth(0, 10, beach)*(1-smooth(12, 49, beach))
swale = smooth(2, 7, drain)*(1-smooth(7, 17, drain))
rough = dune*(.25+.24*medium+.13*large+.06*small) + natural*.12*var
rough += sandy*(.07*medium+.04*small) - swale*(.06+.04*small)
rough *= safe*smooth(2, 12, coast)*smooth(0, 4, drain)
exposed = safe*smooth(1, 5, coast)*np.maximum(
    sandy*(1-smooth(18, 61, coast)), swale*natural)
erosion = wash(base+rough, exposed)
print('Maximum cut and deposit (m)', erosion.min(), erosion.max(), flush=True)
# Keep a dedicated bed channel for detail control. Two signed cm samples per post.
def encode(a):
    return np.rint(np.clip(a[::2, ::2]*100, -127, 127)).astype('i1')


bed, relief = encode(base), encode(rough+erosion)
assert not np.any((bed | relief)[(np.minimum(street, plot) <= 4)[::2, ::2]])
OUT.joinpath('terrain.bin').write_bytes(gzip.compress(bed.tobytes()+relief.tobytes(), mtime=0))
del bed, relief, exposed, swale
# Paint in sRGB. Distances, local slope and drainage define transitions.
color = np.zeros((H+1, W+1, 3), dtype='f')


def tint(rgb, amount=1):
    for i, c in enumerate(rgb):
        color[:, :, i] += (c-color[:, :, i])*amount


tint((162, 170, 124))
tint((122, 148, 91), smooth(-.48, .56, var)*.77)
tint((120, 151, 86), natural)
tint((91, 124, 74), gaussian_filter(mask(5).astype('f'), 3))
tint((99, 139, 110), gaussian_filter(mask(6).astype('f'), 3))
tint((189, 178, 153), 1-smooth(1, 10, plot+var*4))
tint((184, 171, 140), .8*(1-smooth(0, 5, street+small*1.3)))
tint((169, 164, 150), gaussian_filter(mask(3).astype('f'), .85))
tint((97, 113, 85), 1-smooth(2, 13, drain+var*4))
tint((126, 120, 100), 1-smooth(0, 5, drain+small))
tint((83, 140, 142), gaussian_filter((channels | mask(2)).astype('f'), .78))
# Laterite, stone apron and a narrow damp band along the river revetment.
tint((183, 162, 127), 1-smooth(2, 13, coast+var*5))
tint((126, 112, 92), 1-smooth(2, 6, coast+small*1.5))
tint((84, 91, 78), 1-smooth(0, 2.6, coast+grain*.9))
tint((172, 147, 113), (1-smooth(0, 4.4, coast))*smooth(-.3, .6, grain+small))
edge = beach + large*8 + medium*5 + small*3 + grain*1.7
tint((189, 176, 125), smooth(-11, 2, edge)*.78)
tint((231, 210, 170), smooth(-5, 8, edge))
tint((216, 187, 140), dune*.45)
tint((146, 152, 92), dune*smooth(.27, .81, var+.28*grain))
# Rounded colour bands keep long, sparsely sampled coastline segments readable.
wet = gaussian_filter(coast, 3) + 5*large + 1.6*medium + .48*small
tint((201, 172, 130), sandy*(1-smooth(7, 26, wet)))
tint((161, 142, 111), sandy*(1-smooth(1, 10, wet)))
tint((228, 208, 172), sandy*(1-smooth(.5, 3, coast+small*.9)))
# A few broken high-water marks follow the profile inland of the fixed coast.
tint((239, 220, 186), .43*sandy*(1-smooth(0, 1.8, np.abs(wet-9))))
tint((155, 127, 93), .33*sandy*(1-smooth(0, 1.2, np.abs(wet-14))))
tint((244, 223, 187), .65*sandy*(1-smooth(0, 1.2, np.abs(wet-15))))
# Water is still drawn by the exact vector polygon. Prevent land beyond the
# supplied coast from producing isolated coastal fragments on the city side.
dz, dx = np.gradient(gaussian_filter(base+rough+erosion, 1.2))
tone = 23*var + 7*small + 5*grain
tone *= (1-.51*sandy)*(1-.45*(street < 2))
tone += np.clip(104*(dx-dz), -16, 16)+erosion*480
tone -= 25*(1-smooth(0, 3.5, plot))+11*(1-smooth(0, 2, street))
tone += grain*(1-smooth(1, 6, coast))*(1-sandy)*32
color += tone[:, :, None]
# Estuary contact colours cover submerged sediment only. The separate exact
# water polygon clips this margin. Leave open water at its existing flat tone.
offshore = gaussian_filter(distance(~ocean), 1.5)
shoal = gaussian_filter(distance(sand), 3)
sandbank = 1-smooth(5, 55, shoal)
margin = offshore + (large*4 + medium*1.4 + small*.7)*smooth(0, 9, offshore)
tint((86, 154, 163), ocean)
tint((97, 157, 153), ocean*(1-smooth(0, 16, margin)))
tint((105, 134, 122), ocean*(1-smooth(0, 4, offshore+grain)))
tint((117, 183, 175), ocean*sandbank*(1-smooth(0, 32, margin)))
tint((173, 202, 179), ocean*sandbank*(1-smooth(1, 10, margin+medium)))
tint((228, 225, 195), ocean*sandbank*(1-smooth(.3, 3.2, offshore+grain*.8)))
# The outside of the local texture blends back to the original base ground.
image = Image.fromarray(np.clip(color[:H, :W], 0, 255).astype('uint8'))
image.save(OUT/'ground.webp', quality=73, method=5)
image.resize((W//2, H//2), Image.Resampling.LANCZOS).save(OUT/'ground-lite.webp', quality=76, method=5)
print(image.size, 'terrain bytes', (OUT/'terrain.bin').stat().st_size, (OUT/'ground.webp').stat().st_size)
