// 썰매 움직임 계산: 출발, 미끄러짐, 마찰, 벽 튕김, 떨어짐
// 이 파일은 화면을 모른다. 화면은 매 프레임 step을 불러서 움직임을 보여 주기만 한다.
//
// 썰매 한 개의 모양: { id, owner, x, y, vx, vy }
//   - id: 썰매 이름표 (예: '0-1')
//   - owner: 주인 (0 = 첫 번째 플레이어, 1 = 두 번째 플레이어)
//   - x, y: 위치 (칸)
//   - vx, vy: 속도 (칸/초). 위로 가면 vy가 음수
import {
  SHEET, START, SLED_RADIUS, FALL_LINE, FRICTION, MAX_SPEED, WALL_BOUNCE, SLED_BOUNCE, STOP_SPEED, MAX_ANGLE, DT,
} from './sheet.js'

// 값을 min ~ max 사이로 자른다
const clamp = (v, min, max) => Math.min(max, Math.max(min, v))

// 썰매를 출발 자리에서 내보낸다.
// angle: 각도(도). 0이면 똑바로 위, 음수면 왼쪽, 양수면 오른쪽
// power: 힘 0 ~ 1
export function launch(owner, shot, id) {
  const angle = clamp(shot.angle, -MAX_ANGLE, MAX_ANGLE)
  const power = clamp(shot.power, 0, 1)
  const speed = power * MAX_SPEED
  const rad = (angle * Math.PI) / 180
  return {
    id,
    owner,
    x: START.x,
    y: START.y,
    vx: Math.sin(rad) * speed,
    vy: -Math.cos(rad) * speed,
  }
}

// 썰매 하나를 dt초만큼 움직인다 (마찰과 벽 포함). 새 썰매를 돌려준다
function moveOne(s, dt) {
  let { x, y, vx, vy } = s
  // 1) 마찰: 속도의 크기만 줄이고 방향은 그대로
  const speed = Math.hypot(vx, vy)
  const slowed = speed - FRICTION * dt
  if (slowed <= STOP_SPEED) {
    vx = 0
    vy = 0
  } else {
    vx = (vx / speed) * slowed
    vy = (vy / speed) * slowed
  }
  // 2) 이동
  x += vx * dt
  y += vy * dt
  // 3) 벽: 넘어간 만큼 안으로 되돌리고, 그 방향 속도를 뒤집어서 줄인다
  const left = SLED_RADIUS
  const right = SHEET.width - SLED_RADIUS
  const bottom = SHEET.height - SLED_RADIUS
  if (x < left) {
    x = left + (left - x)
    vx = -vx * WALL_BOUNCE
  } else if (x > right) {
    x = right - (x - right)
    vx = -vx * WALL_BOUNCE
  }
  if (y > bottom) {
    y = bottom - (y - bottom)
    vy = -vy * WALL_BOUNCE
  }
  return { ...s, x, y, vx, vy }
}

// 두 썰매(같은 무게의 동그라미)가 겹쳤으면 떼어 놓고 튕긴다. a, b를 직접 고친다 (복사본만 넘어온다)
function collide(a, b) {
  let dx = b.x - a.x
  let dy = b.y - a.y
  let dist = Math.hypot(dx, dy)
  const minDist = 2 * SLED_RADIUS
  if (dist >= minDist) return
  // 중심이 완전히 같으면 방향을 정할 수 없으니 위아래로 떼어 놓는다 (0으로 나누기 방지)
  if (dist === 0) {
    dx = 0
    dy = 1
    dist = 1
  }
  // 두 중심을 잇는 방향 (길이 1)
  const nx = dx / dist
  const ny = dy / dist
  // 1) 겹친 만큼 반씩 밀어서 떼어 놓는다
  const push = (minDist - dist) / 2
  a.x -= nx * push
  a.y -= ny * push
  b.x += nx * push
  b.y += ny * push
  // 2) 서로 다가오는 중일 때만 그 방향 속도를 주고받는다 (당구공처럼)
  const approach = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny
  if (approach <= 0) return
  const impulse = (approach * (1 + SLED_BOUNCE)) / 2
  a.vx -= impulse * nx
  a.vy -= impulse * ny
  b.vx += impulse * nx
  b.vy += impulse * ny
}

// 부딪혀 밀려난 썰매가 옆벽·아래벽 밖으로 나가지 않게 위치만 안으로 넣는다
function keepInside(s) {
  s.x = clamp(s.x, SLED_RADIUS, SHEET.width - SLED_RADIUS)
  s.y = Math.min(s.y, SHEET.height - SLED_RADIUS)
}

// 모든 썰매를 dt초만큼 움직인다: 이동 → 부딪힘 → 떨어짐.
// 가운데가 떨어지는 줄(FALL_LINE)을 넘어간 썰매는 떨어져서 빠진다. 입력 배열은 바꾸지 않고 새 배열을 돌려준다.
export function step(sleds, dt = DT) {
  const moved = sleds.map((s) => moveOne(s, dt))
  // 썰매 쌍을 배열 순서대로 검사한다 (그래야 같은 입력이면 결과가 언제나 같다)
  for (let i = 0; i < moved.length; i++) {
    for (let j = i + 1; j < moved.length; j++) collide(moved[i], moved[j])
  }
  moved.forEach(keepInside)
  return moved.filter((s) => s.y >= FALL_LINE)
}

// 모든 썰매가 멈출 때까지 계산해서 멈춘 결과와 걸린 시간(초)을 돌려준다.
// 걸린 시간은 온라인에서 두 폰이 썰매 움직임을 보여 주는 길이를 정할 때 쓴다.
// maxSeconds가 지나도 안 멈추면 (있을 수 없지만 혹시 몰라) 모두 그 자리에 세운다.
export function simulateTimed(sleds, maxSeconds = 30) {
  let now = sleds.map((s) => ({ ...s }))
  const maxSteps = Math.ceil(maxSeconds / DT)
  let steps = 0
  while (steps < maxSteps && !isSettled(now)) {
    now = step(now)
    steps++
  }
  return { sleds: now.map((s) => ({ ...s, vx: 0, vy: 0 })), seconds: steps * DT }
}

// 멈춘 결과만 필요할 때 (컴퓨터가 샷을 미리 해 볼 때, 서버가 결과를 정할 때)
export function simulate(sleds, maxSeconds = 30) {
  return simulateTimed(sleds, maxSeconds).sleds
}

// 모든 썰매가 멈췄는지
export function isSettled(sleds) {
  return sleds.every((s) => s.vx === 0 && s.vy === 0)
}
