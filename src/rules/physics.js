// 썰매 움직임 계산: 출발, 미끄러짐, 마찰, 벽 튕김, 떨어짐
// 이 파일은 화면을 모른다. 화면은 매 프레임 step을 불러서 움직임을 보여 주기만 한다.
//
// 썰매 한 개의 모양: { id, owner, x, y, vx, vy }
//   - id: 썰매 이름표 (예: '0-1')
//   - owner: 주인 (0 = 첫 번째 플레이어, 1 = 두 번째 플레이어)
//   - x, y: 위치 (칸)
//   - vx, vy: 속도 (칸/초). 위로 가면 vy가 음수
import {
  SHEET, START, SLED_RADIUS, FRICTION, MAX_SPEED, WALL_BOUNCE, STOP_SPEED, MAX_ANGLE, DT,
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

// 모든 썰매를 dt초만큼 움직인다. 위쪽 끝을 넘어간 썰매는 떨어져서 빠진다.
// 입력 배열은 바꾸지 않고 새 배열을 돌려준다.
export function step(sleds, dt = DT) {
  return sleds
    .map((s) => moveOne(s, dt))
    .filter((s) => s.y >= -SLED_RADIUS)
}

// 모든 썰매가 멈췄는지
export function isSettled(sleds) {
  return sleds.every((s) => s.vx === 0 && s.vy === 0)
}
