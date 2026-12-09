# 눈꽃마을(맵) 그림으로 썰매 게임 그림을 만든다.
# 만든 그림은 public/art/ 에 저장되고 저장소에 함께 올린다 (게임은 이 그림만 쓴다).
#
# 쓰는 법 (맵 저장소가 옆에 있을 때만 다시 만들면 된다):
#   python3 scripts/make_art.py <맵 저장소 폴더>
#   예) python3 scripts/make_art.py ../snow-village
# 필요한 것: python3 + Pillow
#
# 만드는 그림
#   board.png   — 얼음판 전체 배경: 연못 얼음, 옆벽(눈 덮인 돌·갈대), 위쪽 깨진 얼음 물, 과녁, 바깥 소나무·매화
#   animals.png — 마을 동물 12마리의 뒷모습 (32×32씩 세로로 한 줄에 하나)
#                 줄 순서는 src/net/character.js 의 ANIMALS 와 같아야 한다
import os
import random
import sys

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

random.seed(7)  # 매번 똑같은 그림이 나오게


def load(path):
    return Image.open(os.path.join(MAP, path)).convert('RGBA')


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
    # 얼음: 연못 얼음 색 + 얼룩 + 반짝이는 결
    d.rectangle([ox, oy, ox + SW - 1, oy + SH - 1], fill=ICE)
    for _ in range(130):
        x, y = ox + random.randint(0, SW - 30), oy + random.randint(0, SH - 10)
        d.rectangle([x, y, x + random.randint(10, 40), y + random.randint(3, 8)], fill=ICE_DARK)
    for _ in range(70):
        x, y = ox + random.randint(0, SW - 20), oy + random.randint(0, SH)
        d.line([x, y, x + random.randint(6, 18), y - random.randint(0, 4)], fill=ICE_LIGHT)
    # 위쪽 끝: 깨진 얼음 사이로 보이는 물 (여기를 넘어가면 썰매가 빠진다)
    d.rectangle([ox, 0, ox + SW - 1, oy + 4], fill=WATER)
    for x in range(ox, ox + SW, 8):
        d.rectangle([x, oy + 4, x + 5, oy + 6 + random.randint(0, 5)], fill=LAVENDER)
        d.rectangle([x + 1, oy + 1, x + 3, oy + 1], fill='#7d88b5')
    # 과녁: 얼음 위에 그린 원 (맵의 라벤더·분홍)
    cx, cy = ox + 50 * S, oy + 70 * S
    # 원 크기는 src/rules/sheet.js 의 TARGET.rings 와 같아야 한다 (50, 33, 16)
    for r, c in [(50, LAVENDER), (48.5, SNOW), (33, '#e8a0b0'), (31.5, SNOW), (16, '#d36f86')]:
        d.ellipse([cx - r * S, cy - r * S, cx + r * S, cy + r * S], fill=c)
    d.rectangle([cx - 2, cy - 2, cx + 2, cy + 2], fill='#fef7f4')
    # 출발 줄
    d.rectangle([ox + 20 * S, oy + 398 * S, ox + 80 * S, oy + 398 * S + 1], fill=ICE_LIGHT)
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
