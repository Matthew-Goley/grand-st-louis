"""Lay a reference photo of a real car over the model's long-lens side view, for modelling (not a test).

    python tests/ref_overlay.py grid <photo>                      the photo with a labelled 50 px grid, to read
                                                                  its wheel centres off (saved beside it, _grid.png)
    python tests/ref_overlay.py <type> <photo> <fx,fy> <rx,ry>    the overlay: fx,fy and rx,ry are the front and rear
                                                                  wheel centres in the photo, in its own pixels

First run tests/exo_photo.py <type>: it saves the model's side view and where its wheel centres fall. The photo
is turned round if its car faces left (the model's nose is to the right), scaled and turned a little so its two
wheel centres land exactly on the model's, then blended half and half over it. The result goes to
tests/out/exo/<type>_ref.png: the blend above, and below it the photo and the model side by side at the same scale.
"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw

from common import OUT

D = OUT + 'exo' + os.sep

if sys.argv[1] == 'grid':
    im = Image.open(sys.argv[2]).convert('RGB')
    dr = ImageDraw.Draw(im)
    for x in range(0, im.width, 50):
        dr.line([(x, 0), (x, im.height)], fill=(255, 0, 255) if x % 250 == 0 else (255, 255, 0), width=1)
        if x % 100 == 0:
            dr.text((x + 2, 2), str(x), fill=(255, 255, 255))
    for y in range(0, im.height, 50):
        dr.line([(0, y), (im.width, y)], fill=(255, 0, 255) if y % 250 == 0 else (255, 255, 0), width=1)
        if y % 100 == 0:
            dr.text((2, y + 2), str(y), fill=(255, 255, 255))
    out = os.path.splitext(sys.argv[2])[0] + '_grid.png'
    im.save(out)
    print(out)
    sys.exit()

t, photo = sys.argv[1], sys.argv[2]
fx, fy = map(float, sys.argv[3].split(','))
rx, ry = map(float, sys.argv[4].split(','))
side = Image.open(D + t + '_side.png').convert('RGB')
meta = json.load(open(D + t + '_side.json'))
ref = Image.open(photo).convert('RGB')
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
blend = Image.blend(side, canvas, 0.5)
dr = ImageDraw.Draw(blend)
for (x, y) in (meta['front'], meta['rear']):
    dr.ellipse([x - 3, y - 3, x + 3, y + 3], outline=(0, 255, 255))
dr.line([(0, meta['ground']), (side.width, meta['ground'])], fill=(0, 255, 255))
out = Image.new('RGB', (side.width, side.height * 2), (0, 0, 0))
out.paste(blend, (0, 0))
half = side.width // 2
out.paste(canvas.resize((half, side.height // 2)), (0, side.height))
out.paste(side.resize((half, side.height // 2)), (half, side.height))
out.save(D + t + '_ref.png')
print(D + t + '_ref.png', 'scale %.3f, turned %.2f degrees' % (k, math.degrees(ang)))
