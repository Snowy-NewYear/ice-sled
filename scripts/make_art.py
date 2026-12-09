# 눈꽃마을(맵) 그림으로 썰매 게임 그림을 만든다.
# 만든 그림은 public/art/ 에 저장되고 저장소에 함께 올린다 (게임은 이 그림만 쓴다).
#
# 쓰는 법 (맵 저장소가 옆에 있을 때만 다시 만들면 된다):
#   python3 scripts/make_art.py <맵 저장소 폴더>
#   예) python3 scripts/make_art.py ../snow-village
# 필요한 것: python3 + Pillow + numpy
#
# 만드는 그림
#   board.png   — 얼음판 전체 배경: 연못 얼음, 옆벽(눈 덮인 돌·갈대), 위쪽 깨진 얼음 물, 과녁, 바깥 소나무·매화
#   animals.png — 마을 동물 12마리의 뒷모습 (32×32씩 세로로 한 줄에 하나)
#                 줄 순서는 src/net/character.js 의 ANIMALS 와 같아야 한다
import os
import random
import sys

import numpy as np
from PIL import Image, ImageDraw

if len(sys.argv) < 2:
    sys.exit('맵 저장소 폴더를 알려 주세요: python3 scripts/make_art.py ../snow-village')
MAP = os.path.join(sys.argv[1], 'world')
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'art')
os.makedirs(OUT, exist_ok=True)

# ── 크기: src/ui/drawSheet.js 의 ART 와 같아야 한다 ──
S = 2                       # 1칸 = 2픽셀
SW, SH = 100 * S, 420 * S   # 얼음판 (게임 칸 100×420)
PAD_X, PAD_TOP, PAD_BOTTOM = 70, 30, 30
W, H = SW + PAD_X * 2, SH + PAD_TOP + PAD_BOTTOM

# 동물 순서 (src/net/character.js 의 ANIMALS)
ANIMALS = ['rabbit', 'dog', 'tiger', 'pig', 'cow', 'horse',
           'sheep', 'monkey', 'chicken', 'mouse', 'dragon', 'snake']

# 맵 연못 구역의 색
SNOW, ICE, ICE_DARK, ICE_LIGHT = '#f6ecef', '#c5ddee', '#afcee5', '#e8f3fa'
LAVENDER, LAVENDER_DARK, WATER = '#8e94be', '#5e698f', '#5e698f'
SNOW_SPECK, SPARKLE = '#e8dbe6', '#fef7f4'

random.seed(7)  # 매번 똑같은 그림이 나오게
rng = np.random.default_rng(7)


def load(path):
    return Image.open(os.path.join(MAP, path)).convert('RGBA')


def hex_rgb(c):
    return tuple(int(c[i:i + 2], 16) for i in (1, 3, 5))


def mix(a, b, t):
    """색 a를 색 b 쪽으로 t만큼 섞는다 (0이면 a, 1이면 b)"""
    a, b = hex_rgb(a), hex_rgb(b)
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def noise(w, h, cell):
    """부드러운 얼룩 무늬 (0~1): 작은 무작위 그림을 부드럽게 늘려서 만든다"""
    small = (rng.random((h // cell + 2, w // cell + 2)) * 255).astype('uint8')
    big = Image.fromarray(small).resize((w + cell * 2, h + cell * 2), Image.BICUBIC)
    return np.asarray(big, dtype=float)[cell:cell + h, cell:cell + w] / 255


def ice_tones(w, h):
    """맵 연못처럼 두 가지 얼음색 얼룩. 경계는 체크무늬로 섞는다(픽셀아트 디더링).
    돌려주는 값: 칸마다 0(밝은 얼음) 또는 1(어두운 얼음)"""
    n = noise(w, h, 28) * 0.7 + noise(w, h, 9) * 0.3
    t = np.median(n)
    ys, xs = np.mgrid[0:h, 0:w]
    checker = (xs + ys) % 2 == 0
    dark = n > t
    band = np.abs(n - t) < 0.018
    dark[band] = checker[band]
    return dark


def board():
    img = Image.new('RGBA', (W, H), SNOW)
    d = ImageDraw.Draw(img)
    ox, oy = PAD_X, PAD_TOP
    # 바깥 눈밭: 눈 덮인 소나무와 매화
    trees = [load(f'pond/o_pine{i}.png') for i in range(4)] + [load('pond/o_plum.png')]
    for y in range(-30, H, 90):
        for side in (0, 1):
            t = random.choice(trees)
            x = random.randint(-45, PAD_X - 65) if side == 0 else W - PAD_X + random.randint(-10, 25)
            img.alpha_composite(t, (x, y + random.randint(-12, 12)))
    # 눈밭의 얼룩 (맵 눈밭처럼 연보라 점들)
    for _ in range(260):
        x, y = random.randrange(0, W, 2), random.randrange(0, H, 2)
        if ox - 8 < x < ox + SW + 8 and y > oy - 8:
            continue
        for k in range(random.randint(1, 3)):
            d.rectangle([x + k * 2, y + (k % 2) * 2, x + k * 2 + 1, y + (k % 2) * 2 + 1], fill=SNOW_SPECK)
    # 얼음: 맵 연못처럼 두 가지 얼음색 얼룩 + 과녁(얼음 무늬가 비쳐 보이게 색을 섞는다)
    dark = ice_tones(SW, SH)
    ys, xs = np.mgrid[0:SH, 0:SW]
    # 과녁: 원 크기는 src/rules/sheet.js 의 TARGET.rings 와 같아야 한다 (50, 33, 16)
    cx, cy = 50 * S, 70 * S
    dist = np.hypot(xs + 0.5 - cx, ys + 0.5 - cy) / S  # 칸 단위 거리
    rgb = np.zeros((SH, SW, 3), dtype='uint8')
    zones = [  # (바깥 반지름, 밝은 얼음 위 색, 어두운 얼음 위 색)
        (1e9, hex_rgb(ICE), hex_rgb(ICE_DARK)),
        (50, mix(ICE, '#f3f1fc', 0.6), mix(ICE_DARK, '#f3f1fc', 0.6)),
        (33, mix(ICE, '#f4c6d0', 0.7), mix(ICE_DARK, '#f4c6d0', 0.7)),
        (16, hex_rgb('#d97a90'), hex_rgb('#cf6f86')),
    ]
    for r, light, deep in zones:
        inside = dist <= r
        rgb[inside & ~dark] = light
        rgb[inside & dark] = deep
    # 원 테두리: 바깥은 연보라, 가운데는 분홍, 안쪽은 진분홍 (2픽셀 굵기) + 안쪽에 밝은 줄
    for r, line, shine in [(50, LAVENDER, SPARKLE), (33, '#e195a9', SPARKLE), (16, '#b4566e', '#eea3b4')]:
        rgb[(dist <= r) & (dist > r - 1)] = hex_rgb(line)
        rgb[(dist <= r - 1) & (dist > r - 1.5)] = hex_rgb(shine)
    img.paste(Image.fromarray(rgb), (ox, oy))
    d = ImageDraw.Draw(img)
    # 가운데 눈꽃 표시
    gx, gy = ox + cx, oy + cy
    for dx, dy in [(0, 0), (1, 0), (-1, 0), (0, 1), (0, -1), (2, 0), (-2, 0), (0, 2), (0, -2),
                   (3, 3), (-3, 3), (3, -3), (-3, -3), (0, 4), (0, -4), (4, 0), (-4, 0)]:
        d.point((gx + dx, gy + dy), fill=SPARKLE)
    # 얼음 금 (가는 연보라 선): 과녁은 피해서
    for _ in range(9):
        x, y = random.randint(8, SW - 8), random.randint(30, SH - 10)
        if (x - cx) ** 2 + (y - cy) ** 2 < (54 * S) ** 2:
            continue
        for _ in range(random.randint(14, 30)):
            d.point((ox + x, oy + y), fill=LAVENDER)
            x = min(SW - 2, max(1, x + random.choice((-1, 0, 1))))
            y += random.choice((1, 1, 2))
            if y >= SH - 2:
                break
    # 반짝이는 결 (맵처럼 흰 점선 물결)
    for _ in range(26):
        x, y = random.randint(4, SW - 50), random.randint(30, SH - 10)
        if (x + 20 - cx) ** 2 + (y - cy) ** 2 < (54 * S) ** 2:
            continue
        for k in range(random.randint(3, 6)):
            wy = y + (1 if k % 2 else 0)
            d.line([ox + x, oy + wy, ox + x + 5, oy + wy], fill=SNOW)
            x += 8
    # 작은 반짝임
    for _ in range(30):
        x, y = ox + random.randint(2, SW - 3), oy + random.randint(20, SH - 3)
        d.point((x, y), fill=SPARKLE)
    # 벽 쪽 그늘 (둑 아래 얼음이 살짝 어둡게)
    for k, c in enumerate([LAVENDER, ICE_DARK]):
        d.line([ox + k, oy, ox + k, oy + SH - 1], fill=c)
        d.line([ox + SW - 1 - k, oy, ox + SW - 1 - k, oy + SH - 1], fill=c)
    # 위쪽 끝: 깨진 얼음 사이로 보이는 물 (여기를 넘어가면 썰매가 빠진다)
    d.rectangle([ox, 0, ox + SW - 1, oy + 4], fill=WATER)
    for x in range(ox, ox + SW, 8):
        d.rectangle([x, oy + 4, x + 5, oy + 6 + random.randint(0, 5)], fill=LAVENDER)
        d.rectangle([x + 1, oy + 1, x + 3, oy + 1], fill='#7d88b5')
    for _ in range(10):  # 물결
        x, y = ox + random.randint(4, SW - 16), random.randint(2, oy - 6)
        d.line([x, y, x + random.randint(5, 12), y], fill='#7d88b5')
    # 출발 줄
    for x in range(ox + 20 * S, ox + 80 * S, 6):  # 점선
        d.rectangle([x, oy + 398 * S, x + 3, oy + 398 * S + 1], fill=SPARKLE)
    # 옆벽·아래벽: 눈 덮인 돌 둑 (맞으면 튕기는 곳) + 갈대
    rocks = [load(f'pond/o_rock{i}.png') for i in range(27)]
    reeds = [load(f'pond/o_reed{i}.png') for i in range(22)]
    for y in range(oy - 4, oy + SH, 12):
        img.alpha_composite(random.choice(rocks), (ox - 20 + random.randint(-2, 1), y))
        img.alpha_composite(random.choice(rocks), (ox + SW - 4 + random.randint(-1, 2), y))
    for y in range(oy + 10, oy + SH - 40, 75):
        img.alpha_composite(random.choice(reeds), (ox - 46, y))
        img.alpha_composite(random.choice(reeds), (ox + SW + 4, y + 35))
    for x in range(ox - 14, ox + SW, 18):
        img.alpha_composite(random.choice(rocks), (x, oy + SH - 6))
    img.save(os.path.join(OUT, 'board.png'))


def animals():
    sheet = Image.new('RGBA', (32, 32 * len(ANIMALS)), (0, 0, 0, 0))
    for i, a in enumerate(ANIMALS):
        walk = load(f'chars/characters/{a}/{a}_walk_sheet_128x128.png')
        # 걷기 그림의 줄 순서: 앞, 왼쪽, 오른쪽, 뒤 → 4번째 줄 첫 그림이 뒷모습
        sheet.alpha_composite(walk.crop((0, 96, 32, 128)), (0, 32 * i))
    sheet.save(os.path.join(OUT, 'animals.png'))


board()
animals()
print('만들었어요:', os.path.abspath(OUT))
