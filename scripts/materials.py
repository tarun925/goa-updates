"""Offline, deterministic BC3 array baker. No source imagery or external textures."""
from pathlib import Path
from io import BytesIO
import gzip
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image

N = 128
out = Path('dist/environment')
y, x = (np.indices((N, N)) + .5) / N
rng = np.random.default_rng(44081)
layers = []


def noise(radius):
    f = gaussian_filter(rng.normal(size=x.shape), radius, mode='wrap')
    return f / f.std()


def layer(period, rough, gain, height, ao=1):
    # Derive tangent normals from metre-scale differences, including the wrap.
    def slope(axis):
        return (np.roll(height, 1, axis) - np.roll(height, -1, axis)) * N / (2 * period)
    dx, dy = slope(1), slope(0)
    scale = .5 / np.sqrt(1 + dx*dx + dy*dy)
    pixels = np.stack([.5+scale*dx, .5+scale*dy, np.clip(rough+fine*.026, .05, 1), gain*ao*.67], axis=2)
    layers.append(Image.fromarray(np.uint8(np.clip(pixels, 0, 1)*255+.5)))


def joint(a, w):
    return np.clip((np.minimum(a, 1-a)-w*.2)/w, 0, 1)


def masonry(nx, ny, offset):
    row = np.floor(y*ny).astype(int)
    u = (x*nx + offset*(row%2)) % nx
    return u%1, (y*ny)%1, rng.normal(size=(ny, nx))[row,u.astype(int)]


fine, grain, coarse, clouds = (noise(r) for r in (0, .75, 3, 11))
# Concrete with porous fines and occasional aggregate pits.
pits = np.clip(-grain-1.55, 0, 1)
layer(1.5, .89, 1+.065*clouds+.045*coarse+.06*fine, .0015*grain-.003*pits, 1-.18*pits)
# Mangalore-style lapped clay tile. 20 cm pitch, 30 cm exposed course.
u,v,shade = masonry(6,4,0)
roll = (.5+.5*np.cos(2*np.pi*(u-.22)))**1.5
lip = joint(v,.071)
layer(1.2, .78, .99+.085*shade+.048*coarse+.06*fine+.1*roll,
      .029*roll+.018*(1-v)*lip+.0012*grain, (.56+.44*lip)*(.79+.21*joint(u,.073)))
# Painted lime plaster and whitewash.
for rough, weight in [(.81, .062), (.92, .034)]:
    layer(1.5, rough, 1+weight*(clouds+coarse*.55+grain*.8), .00082*grain+.0005*coarse)
u,v,shade=masonry(3,6,.5)
bed=joint(u,.021)*joint(v,.044)
layer(1.2,.95,1+.16*shade+.11*grain+.075*coarse,.008*bed+.0028*grain,.67+.33*bed-.24*pits)
# Asphalt aggregate and sealed road paint.
layer(.96,.94,1+.18*fine+.12*grain+.059*coarse,.0012*fine+.001*grain)
# Alternating pairs of interlocking pavers, each 20 by 10 cm.
i,j=np.floor(x*6),np.floor(y*6)
a,b=x*6%1,y*6%1
even=(i+j)%2==0
s,t=np.where(even,a,b),np.where(even,b,a)*2%1
bevel=joint(s,.055)*joint(t,.105)
layer(1.2,.88,1+.08*grain+.065*coarse+.04*clouds,.006*bevel+.001*grain,.51+.49*bevel)
layer(.64,.71,.98+.05*fine-.16*pits,.00054*grain)
# Beach, exposed earth and grass.
layer(.8,.94,1+.084*fine+.055*coarse,.00081*grain+.0012*coarse)
layer(1.1,.96,1+.12*grain+.11*coarse,.003*grain+.003*coarse)
blade=gaussian_filter(fine,(2,.4),mode='wrap')*2
layer(.8,.92,1+.23*blade+.09*clouds,.003*blade+.002*grain)
# Bark, glazing, painted steel, bare metal and timber.
fibre=gaussian_filter(fine,(7,.7),mode='wrap')*6
layer(.94,.91,1+.18*fibre+.11*coarse,.0026*fibre+.001*grain)
layer(2,.21,1+.023*clouds,.00022*clouds)
layer(.8,.49,1+.027*coarse,.00025*grain)
layer(.8,.38,1+.07*fibre,.00029*fibre)
lines=np.sin((x*26+.29*clouds)*np.pi*2)
layer(.86,.74,1+.088*fibre+.075*lines+.05*clouds,.00052*fibre+.00042*lines)

# BC3 stores the albedo/occlusion independently from normal + roughness.
# Include each mip explicitly for native compressed uploads on WebGL 2.
data = bytearray()
for n in (128,64,32,16,8,4,2,1):
    for image in layers:
        stream=BytesIO()
        image.resize((n,n), Image.Resampling.BOX).save(stream,format='DDS',pixel_format='DXT5')
        data.extend(stream.getvalue()[128:])
assert len(layers)==16
(out/'surfaces.bin').write_bytes(gzip.compress(data,mtime=0))
print(len(data), (out/'surfaces.bin').stat().st_size)
