// 얼음판 그리기 (캔버스)
// 배경(public/art/board.png)과 동물 그림(public/art/animals.png)은 눈꽃마을 맵 그림으로 만들었다
// (scripts/make_art.py). 그 위에 썰매·조준 화살표·힘 게이지를 그린다.
// 작은 캔버스에 그린 뒤 CSS로 늘려서(image-rendering: pixelated) 픽셀아트처럼 보이게 한다.
import { START, SLED_RADIUS, MAX_ANGLE } from '../rules/sheet.js'
import { ANIMALS } from '../net/character.js'

// 배경 그림의 크기와 얼음판 위치 (scripts/make_art.py 와 같아야 한다)
// viewTop, viewHeight: 화면에 보여 줄 부분. 얼음판 위아래의 남는 눈밭을 잘라서 얼음판을 크게 보여 준다
export const ART = { width: 340, height: 900, padX: 70, padTop: 30, scale: 2, viewTop: 22, viewHeight: 858 }

// 플레이어 색 (썰매 좌석, 화살표, 점수판): 0 = 빨강(나), 1 = 파랑(상대)
export const COLORS = [
  { body: '#e5677a', dark: '#8c2f44', light: '#ffb3bf' },
  { body: '#5b7fd6', dark: '#2c3f86', light: '#b3c8ff' },
]

// 그림 불러오기 (처음 한 번만). 다 불러오기 전에는 그림 대신 색으로 채운다
const images = {}
function image(name) {
  if (!images[name] && typeof Image !== 'undefined') {
    images[name] = new Image()
    images[name].src = `art/${name}.png` // 페이지 주소 기준 (vite base './')
  }
  const img = images[name]
  return img && img.complete && img.naturalWidth > 0 ? img : null
}

// 썰매 하나: 위에서 본 나무 썰매 + 좌석 색 + 타고 있는 동물(뒷모습)
// sled.x, sled.y 는 칸 단위, scale 은 1칸의 픽셀 수
export function drawSled(ctx, sled, animal, scale) {
  const c = COLORS[sled.owner]
  const x = Math.round(sled.x * scale)
  const y = Math.round(sled.y * scale)
  const r = SLED_RADIUS * scale // 16픽셀
  // 그림자
  ctx.fillStyle = 'rgba(94, 105, 143, 0.35)'
  ctx.fillRect(x - r + 2, y - r + 6, r * 2, r * 2)
  // 나무 썰매 몸통과 양쪽 날
  ctx.fillStyle = '#4a2e14'
  ctx.fillRect(x - r - 2, y - r - 3, 4, r * 2 + 6)
  ctx.fillRect(x + r - 2, y - r - 3, 4, r * 2 + 6)
  ctx.fillStyle = '#8a5a2b'
  ctx.fillRect(x - r + 2, y - r + 1, r * 2 - 4, r * 2 - 2)
  ctx.fillStyle = '#b07a43'
  for (let k = -r + 4; k < r - 1; k += 6) ctx.fillRect(x - r + 3, y + k, r * 2 - 6, 2)
  // 좌석 (누구 썰매인지 색으로)
  ctx.fillStyle = c.dark
  ctx.fillRect(x - r + 4, y - 3, r * 2 - 8, 14)
  ctx.fillStyle = c.body
  ctx.fillRect(x - r + 6, y - 1, r * 2 - 12, 10)
  // 타고 있는 동물 (32×32 뒷모습을 1.5배인 48×48로): 썰매 위에 앉은 것처럼 조금 위로
  const sheet = image('animals')
  const row = Math.max(0, ANIMALS.indexOf(animal))
  if (sheet) ctx.drawImage(sheet, 0, row * 32, 32, 32, x - 24, y - 38, 48, 48)
}

// 썰매에서 angle(도) 방향으로 뻗는 점선. 화살표가 움직이는 범위와 정가운데를 보여 준다
function drawAimLine(ctx, angle, scale, color, size) {
  const rad = (angle * Math.PI) / 180
  for (let d = SLED_RADIUS + 14; d < 56; d += 4) {
    const px = Math.round((START.x + Math.sin(rad) * d) * scale)
    const py = Math.round((START.y - Math.cos(rad) * d) * scale)
    ctx.fillStyle = color
    ctx.fillRect(px - size / 2, py - size / 2, size, size)
  }
}

// 화살표가 오갈 수 있는 범위: 썰매에서 위로 펼친 부채꼴 (-MAX_ANGLE ~ MAX_ANGLE)
function drawAimFan(ctx, scale) {
  const cx = START.x * scale
  const cy = START.y * scale
  const r = 56 * scale // 화살촉보다 조금 더 멀리
  // 캔버스 각도는 오른쪽이 0, 시계 방향. 위쪽(-90°)을 가운데로 양쪽 MAX_ANGLE만큼 편다
  const mid = -Math.PI / 2
  const half = (MAX_ANGLE * Math.PI) / 180
  ctx.beginPath()
  ctx.moveTo(cx, cy)
  ctx.arc(cx, cy, r, mid - half, mid + half)
  ctx.closePath()
  ctx.fillStyle = 'rgba(255, 246, 230, 0.45)' // 크림색 반투명
  ctx.fill()
  ctx.strokeStyle = 'rgba(63, 51, 146, 0.55)' // 남보라 테두리
  ctx.lineWidth = 2
  ctx.stroke()
}

// 조준 표시: 방향 화살표와 힘 게이지
function drawAim(ctx, aim, scale) {
  const c = COLORS[aim.owner]
  // 방향 단계: 화살표가 오가는 범위(반투명 부채꼴)와 정가운데(진한 점선)
  if (aim.stage === 'angle') {
    drawAimFan(ctx, scale)
    drawAimLine(ctx, 0, scale, '#3f3392', 4)
  }
  const rad = (aim.angle * Math.PI) / 180
  const dx = Math.sin(rad)
  const dy = -Math.cos(rad)
  // 화살표 몸통: 점을 이어 찍어서 픽셀 느낌으로
  for (let d = SLED_RADIUS + 14; d < 50; d += 2) {
    const px = Math.round((START.x + dx * d) * scale)
    const py = Math.round((START.y + dy * d) * scale)
    ctx.fillStyle = c.dark
    ctx.fillRect(px - 2, py - 2, 4, 4)
    ctx.fillStyle = c.body
    ctx.fillRect(px - 1, py - 1, 2, 2)
  }
  // 화살촉
  const tipX = (START.x + dx * 54) * scale
  const tipY = (START.y + dy * 54) * scale
  ctx.fillStyle = c.body
  ctx.strokeStyle = c.dark
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(tipX, tipY)
  ctx.lineTo(tipX - dx * 6 * scale + dy * 4 * scale, tipY - dy * 6 * scale - dx * 4 * scale)
  ctx.lineTo(tipX - dx * 6 * scale - dy * 4 * scale, tipY - dy * 6 * scale + dx * 4 * scale)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  // 힘 게이지: 썰매 오른쪽 세로 막대 (힘 단계에서만 보인다). 아래에서 위로 찬다.
  // 맵 카드처럼 크림색 + 남보라 테두리
  if (aim.stage === 'power') {
    const gw = 5 * scale
    const gh = 44 * scale
    const gx = (START.x + 20) * scale
    const gy = (START.y + SLED_RADIUS) * scale - gh
    ctx.fillStyle = '#3f3392'
    ctx.fillRect(gx - 2, gy - 2, gw + 4, gh + 4)
    ctx.fillStyle = '#fff6e6'
    ctx.fillRect(gx, gy, gw, gh)
    const filled = Math.round(gh * aim.power)
    ctx.fillStyle = aim.power > 0.85 ? '#d36f86' : '#f2b552'
    ctx.fillRect(gx, gy + gh - filled, gw, filled)
    // 힘 가이드 선: 이 높이에서 멈추면 과녁 정중앙에 멈춘다. 게이지보다 조금 넓게 긋고 옆에 "과녁"
    if (aim.guide > 0) {
      const ly = Math.round(gy + gh - gh * aim.guide)
      ctx.fillStyle = '#3f3392'
      ctx.fillRect(gx - 4, ly - 1, gw + 8, 3)
      ctx.font = '12px Jua, sans-serif'
      ctx.textBaseline = 'middle'
      ctx.fillText('과녁', gx + gw + 7, ly + 1)
    }
  }
}

// 화면 전체를 그린다.
// sleds: 그릴 썰매들, animals: [플레이어0 동물, 플레이어1 동물]
// aim: 조준 중이면 { angle, power, stage, owner }, 아니면 null
export function drawSheet(ctx, { sleds, aim, animals }) {
  const { scale, padX, padTop } = ART
  ctx.imageSmoothingEnabled = false
  ctx.save()
  ctx.translate(0, -ART.viewTop) // 보여 줄 부분만 캔버스에 들어오게 위로 올린다
  const board = image('board')
  if (board) ctx.drawImage(board, 0, 0)
  else {
    ctx.fillStyle = '#c5ddee' // 그림을 불러오는 동안
    ctx.fillRect(0, 0, ART.width, ART.height)
  }
  ctx.save()
  ctx.translate(padX, padTop) // 이제부터 (0,0)이 얼음판 왼쪽 위
  // 위쪽에 있는 썰매부터 그려야 아래 썰매의 동물이 위 썰매를 자연스럽게 가린다
  const list = [...sleds]
  if (aim) list.push({ owner: aim.owner, x: START.x, y: START.y, waiting: true }) // 던질 썰매
  list.sort((a, b) => a.y - b.y)
  if (aim) drawAim(ctx, aim, scale)
  for (const s of list) drawSled(ctx, s, animals[s.owner], scale)
  ctx.restore()
  ctx.restore()
}
