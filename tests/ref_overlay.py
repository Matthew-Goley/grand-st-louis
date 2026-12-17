"""Lay a reference photo of a real car over the model's long-lens side view, for modelling (not a test).

    python tests/ref_overlay.py grid <photo>                      the photo with a labelled 50 px grid, to read
                                                                  its wheel centres off (saved beside it, _grid.png)
    python tests/ref_overlay.py <type> <photo> <fx,fy> <rx,ry>    the overlay of a side-on photo: fx,fy and rx,ry are
                                                                  the front and rear wheel centres in its own pixels
    python tests/ref_overlay.py <type> <photo> fc ft fb rc rt rb  a three-quarter photo straightened onto the side:
                                                                  the near front wheel's hub, tyre top and tyre bottom,
                                                                  then the near rear wheel's, each x,y in its pixels

First run tests/exo_photo.py <type>: it saves the model's side view and where its wheel centres fall. The photo
is turned round if its car faces left (the model's nose is to the right), scaled and turned a little so its two
wheel centres land exactly on the model's, then blended half and half over it. The result goes to
tests/out/exo/<type>_ref.png, cropped round the car and doubled: the photo with the model's outline in cyan over it,
the two blended, and the model alone. Run tests/exo_photo.py --side <type> first for the model's side view.
"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw

from common import OUT

D = OUT + 'exo' + os.sep

if sys.argv[1] == 'grid':
    # lines every 25 px (every 100 brighter), each labelled with its number along its length, to read points off
    im = Image.open(sys.argv[2]).convert('RGB')
    dr = ImageDraw.Draw(im)
    for x in range(0, im.width, 25):
        dr.line([(x, 0), (x, im.height)], fill=(255, 0, 255) if x % 100 == 0 else (255, 255, 0) if x % 50 == 0 else (90, 200, 255), width=1)
    for y in range(0, im.height, 25):
        dr.line([(0, y), (im.width, y)], fill=(255, 0, 255) if y % 100 == 0 else (255, 255, 0) if y % 50 == 0 else (90, 200, 255), width=1)
    for x in range(0, im.width, 50):
        for y in range(0, im.height, 100):
            dr.text((x + 2, y + 2), str(x), fill=(255, 255, 255))
    for y in range(50, im.height, 50):
        for x in range(0, im.width, 200):
            dr.text((x + 2, y + 2), str(y), fill=(0, 255, 0))
    out = os.path.splitext(sys.argv[2])[0] + '_grid.png'
    im.save(out)
    print(out)
    sys.exit()

t, photo = sys.argv[1], sys.argv[2]
side = Image.open(D + t + '_side.png').convert('RGB')
meta = json.load(open(D + t + '_side.json'))
ref = Image.open(photo).convert('RGB')
P = [tuple(map(float, a.split(','))) for a in sys.argv[3:]]
if len(P) == 6:
    # six points: each near-side wheel's hub, tyre top and tyre bottom (front wheel first). The photo's side of the
    # car is straightened onto the model's side view by the perspective that carries those six onto the model's own
    # (fitted by least squares), so a three-quarter photo can be compared too; anything set in from the wheels' plane
    # (the glasshouse) lands a little toward the camera's end of the car
    import numpy as np
    ppu, cx, cy, mid = meta['ppu'], meta['cx'], meta['cy'], meta['mid']
    tgt = []
    for (axx, r) in ((meta['ax'][0], meta['wr']), (meta['ax'][1], meta['wrR'])):
        for y in (r, 2 * r, 0):
            tgt.append((cx + axx * ppu, cy + (mid - y) * ppu))
    # (the map from the model's picture to the photo, as PIL's perspective transform wants it)
    A, b = [], []
    for (X, Y), (u, v) in zip(tgt, P):
        A.append([X, Y, 1, 0, 0, 0, -u * X, -u * Y]); b.append(u)
        A.append([0, 0, 0, X, Y, 1, -v * X, -v * Y]); b.append(v)
    h = np.linalg.lstsq(np.array(A), np.array(b), rcond=None)[0]
    canvas = ref.transform(side.size, Image.PERSPECTIVE, tuple(h), Image.BICUBIC)
    err = max(math.hypot(*(np.array([(h[0] * X + h[1] * Y + h[2]) / (h[6] * X + h[7] * Y + 1), (h[3] * X + h[4] * Y + h[5]) / (h[6] * X + h[7] * Y + 1)]) - np.array(p))) for (X, Y), p in zip(tgt, P))
    note = 'perspective fit, worst point off by %.1f px in the photo' % err
else:
    fx, fy = P[0]
    rx, ry = P[1]
    # the photo's car facing left: turn it round so its nose is to the right like the model's
    if fx < rx:
        ref = ref.transpose(Image.FLIP_LEFT_RIGHT)
        fx, rx = ref.width - fx, ref.width - rx
    (mfx, mfy), (mrx, mry) = meta['front'], meta['rear']
    # scale and turn so the photo's wheel centres sit on the model's
    k = math.hypot(mfx - mrx, mfy - mry) / math.hypot(fx - rx, fy - ry)
    ang = math.atan2(mfy - mry, mfx - mrx) - math.atan2(fy - ry, fx - rx)
    ref2 = ref.resize((int(ref.width * k), int(ref.height * k)), Image.LANCZOS)
    fx2, fy2 = fx * k, fy * k
    canvas = Image.new('RGB', side.size, (0, 0, 0))
    canvas.paste(ref2, (int(round(mfx - fx2)), int(round(mfy - fy2))))
    if abs(ang) > 0.002:
        canvas = canvas.rotate(-math.degrees(ang), center=(mfx, mfy))
    note = 'scale %.3f, turned %.2f degrees' % (k, math.degrees(ang))
# the model's outline drawn over the photo (its edges, where the model's picture changes sharply), and both cropped
# round the car and doubled
L = meta['len']
box = (int(meta['cx'] - L / 2 * meta['ppu']) - 30, int(meta['ground'] - 17 * meta['ppu']), int(meta['cx'] + L / 2 * meta['ppu']) + 30, int(meta['ground']) + 12)
from PIL import ImageFilter, ImageChops
edges = side.convert('L').filter(ImageFilter.FIND_EDGES).point(lambda v: 255 if v > 40 else 0)
over = canvas.copy()
over.paste((0, 255, 255), mask=edges)
blend = Image.blend(side, canvas, 0.5)
dr = ImageDraw.Draw(blend)
for (x, y) in (meta['front'], meta['rear']):
    dr.ellipse([x - 3, y - 3, x + 3, y + 3], outline=(0, 255, 255))
dr.line([(0, meta['ground']), (side.width, meta['ground'])], fill=(0, 255, 255))
crops = [im.crop(box) for im in (over, blend, side)]
cw, ch = crops[0].width * 2, crops[0].height * 2
out = Image.new('RGB', (cw, ch * 3), (0, 0, 0))
for i, im in enumerate(crops):
    out.paste(im.resize((cw, ch), Image.LANCZOS), (0, ch * i))
# a grid in the model's own units over each panel: x along the car every 2 (labelled), height every 1 (labelled every 2)
dr = ImageDraw.Draw(out)
k2, x0p, y0p = meta['ppu'] * 2, box[0], box[1]
for i in range(3):
    for xu in range(-int(L / 2) - 2, int(L / 2) + 3, 2):
        X = (meta['cx'] + xu * meta['ppu'] - x0p) * 2
        dr.line([(X, ch * i), (X, ch * i + ch)], fill=(255, 255, 255) if xu % 10 == 0 else (150, 150, 150), width=1)
        dr.text((X + 2, ch * i + 2), str(xu), fill=(255, 255, 0))
    for yu in range(0, 18):
        Y = (meta['ground'] - yu * meta['ppu'] - y0p) * 2 + ch * i
        if ch * i <= Y < ch * i + ch:
            dr.line([(0, Y), (cw, Y)], fill=(255, 255, 255) if yu % 5 == 0 else (150, 150, 150), width=1)
            if yu % 2 == 0:
                dr.text((2, Y - 12), str(yu), fill=(0, 255, 0))
out.save(D + t + '_ref.png')
print(D + t + '_ref.png', note)
