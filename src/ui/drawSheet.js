// 얼음판 그리기 (캔버스)
// 작은 캔버스에 그린 뒤 CSS로 크게 늘려서(image-rendering: pixelated) 픽셀아트처럼 보이게 한다.
// scale: 1칸을 캔버스 몇 픽셀로 그릴지
import { SHEET, TARGET, START, SLED_RADIUS } from '../rules/sheet.js'

// 플레이어 색: 0 = 빨강(나), 1 = 파랑(상대)
export const COLORS = [
  { body: '#e0524f', dark: '#7a1f1d', light: '#ff9a8a' },
  { body: '#3d6fd1', dark: '#1d3c7a', light: '#8fb4ff' },
]

// 얼음판 바탕: 얼음, 벽, 위쪽 끝(떨어지는 곳), 과녁, 출발 자리
function drawBoard(ctx, scale) {
  const w = SHEET.width * scale
  const h = SHEET.height * scale
  // 얼음
  ctx.fillStyle = '#e6f5fc'
  ctx.fillRect(0, 0, w, h)
  // 얼음 결: 비스듬한 옅은 줄무늬
  ctx.fillStyle = '#d4edf8'
  for (let y = 0; y < h; y += 14 * scale) {
    ctx.fillRect(6 * scale, y, 10 * scale, scale)
    ctx.fillRect(60 * scale, y + 7 * scale, 14 * scale, scale)
  }
  // 위쪽 끝: 떨어지는 곳이라 어둡게 (열려 있음)
  ctx.fillStyle = '#5a7a99'
  ctx.fillRect(0, 0, w, 2 * scale)
  ctx.fillStyle = '#9fc3dd'
  ctx.fillRect(0, 2 * scale, w, scale)
  // 옆벽·아래벽: 나무 울타리
  ctx.fillStyle = '#8a5a2b'
  ctx.fillRect(0, 0, 2 * scale, h)
  ctx.fillRect(w - 2 * scale, 0, 2 * scale, h)
  ctx.fillRect(0, h - 2 * scale, w, 2 * scale)
  ctx.fillStyle = '#d4a640'
  for (let y = 4 * scale; y < h; y += 20 * scale) {
    ctx.fillRect(0, y, 2 * scale, scale)
    ctx.fillRect(w - 2 * scale, y, 2 * scale, scale)
  }
  // 과녁: 바깥 → 안 (파랑, 흰색, 빨강) + 가운데 점
  const ringColors = ['#4f8fd6', '#ffffff', '#e0524f']
  TARGET.rings.forEach((r, i) => {
    ctx.fillStyle = ringColors[i]
    ctx.beginPath()
    ctx.arc(TARGET.x * scale, TARGET.y * scale, r * scale, 0, Math.PI * 2)
    ctx.fill()
  })
  ctx.fillStyle = '#ffffff'
  ctx.fillRect((TARGET.x - 1.5) * scale, (TARGET.y - 1.5) * scale, 3 * scale, 3 * scale)
  // 출발 줄
  ctx.fillStyle = '#b9dbee'
  ctx.fillRect(20 * scale, (START.y + SLED_RADIUS + 3) * scale, 60 * scale, scale)
}

// 썰매 하나: 위에서 본 둥근 썰매 (몸통 + 테두리 + 반짝임)
export function drawSled(ctx, sled, scale) {
  const c = COLORS[sled.owner]
  const x = sled.x * scale
  const y = sled.y * scale
  const r = SLED_RADIUS * scale
  ctx.fillStyle = c.dark
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = c.body
  ctx.beginPath()
  ctx.arc(x, y, r - scale, 0, Math.PI * 2)
  ctx.fill()
  // 손잡이
  ctx.fillStyle = c.dark
  ctx.fillRect(x - 2 * scale, y - scale / 2, 4 * scale, scale)
  // 반짝임
  ctx.fillStyle = c.light
  ctx.fillRect(x - 3 * scale, y - 3 * scale, scale, scale)
}

// 조준 표시: 방향 화살표와 힘 게이지
function drawAim(ctx, aim, owner, scale) {
  const c = COLORS[owner]
  const rad = (aim.angle * Math.PI) / 180
  const dx = Math.sin(rad)
  const dy = -Math.cos(rad)
  // 화살표 몸통: 점을 이어 찍어서 픽셀 느낌으로
  ctx.fillStyle = c.body
  for (let d = SLED_RADIUS + 3; d < 40; d += 2) {
    const px = Math.round((START.x + dx * d) * scale)
    const py = Math.round((START.y + dy * d) * scale)
    ctx.fillRect(px - scale, py - scale, scale * 2, scale * 2)
  }
  // 화살촉
  const tipX = (START.x + dx * 44) * scale
  const tipY = (START.y + dy * 44) * scale
  ctx.beginPath()
  ctx.moveTo(tipX, tipY)
  ctx.lineTo(tipX - dx * 6 * scale + dy * 4 * scale, tipY - dy * 6 * scale - dx * 4 * scale)
  ctx.lineTo(tipX - dx * 6 * scale - dy * 4 * scale, tipY - dy * 6 * scale + dx * 4 * scale)
  ctx.closePath()
  ctx.fill()
  // 힘 게이지: 출발 자리 아래 가로 막대 (힘 단계에서만 채워진다)
  if (aim.stage === 'power') {
    const gx = 20 * scale
    const gy = (START.y + SLED_RADIUS + 7) * scale
    const gw = 60 * scale
    const gh = 6 * scale
    ctx.fillStyle = '#3b2a1a'
    ctx.fillRect(gx - scale, gy - scale, gw + 2 * scale, gh + 2 * scale)
    ctx.fillStyle = '#f3e3c3'
    ctx.fillRect(gx, gy, gw, gh)
    ctx.fillStyle = aim.power > 0.85 ? '#e0524f' : '#f2a33a'
    ctx.fillRect(gx, gy, Math.round(gw * aim.power), gh)
  }
}

// 얼음판 전체를 그린다.
// sleds: 그릴 썰매들, aim: 조준 중이면 { angle, power, stage, owner }, 아니면 null
export function drawSheet(ctx, { sleds, aim }, scale) {
  ctx.imageSmoothingEnabled = false
  drawBoard(ctx, scale)
  if (aim) {
    drawAim(ctx, aim, aim.owner, scale)
    drawSled(ctx, { owner: aim.owner, x: START.x, y: START.y }, scale) // 던질 썰매
  }
  for (const s of sleds) drawSled(ctx, s, scale)
}
