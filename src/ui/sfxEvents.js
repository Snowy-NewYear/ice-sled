// 효과음을 낼 일 찾기: 물리 계산 한 걸음 전(before)과 후(after)의 썰매를 비교한다
// 마찰만으로는 속도가 한 걸음에 아주 조금(FRICTION × DT)만 줄어든다. 그보다 훨씬 크게 바뀌었으면 무언가에 부딪힌 것이다.
//   - 옆·아래 벽 가까이에서 그쪽 방향 속도가 뒤집혔으면 'wall' (벽에 튕김)
//   - 그 밖에 속도가 크게 바뀌었으면 'hit' (썰매끼리 부딪힘)
// 돌려주는 값: 이번 걸음에 낼 소리 이름 목록 (같은 소리는 한 번만)
import { SHEET, SLED_RADIUS } from '../rules/sheet.js'

const BUMP = 1 // 이만큼(칸/초) 넘게 속도가 바뀌면 부딪힌 것
const QUIET_WALL = 3 // 이보다 느리게 벽에 닿으면 소리를 내지 않는다
const NEAR = SLED_RADIUS + 1.5 // 벽에서 이만큼 안쪽이면 "벽 가까이"

export function sfxEvents(before, after) {
  const was = new Map(before.map((s) => [s.id, s]))
  const found = new Set()
  for (const s of after) {
    const b = was.get(s.id)
    if (!b) continue
    const dv = Math.hypot(s.vx - b.vx, s.vy - b.vy)
    if (dv <= BUMP) continue
    const sideWall = (s.x <= NEAR || s.x >= SHEET.width - NEAR) && Math.sign(s.vx) === -Math.sign(b.vx) && b.vx !== 0
    const bottomWall = s.y >= SHEET.height - NEAR && Math.sign(s.vy) === -Math.sign(b.vy) && b.vy > 0
    if (sideWall || bottomWall) {
      if (Math.abs(sideWall ? b.vx : b.vy) >= QUIET_WALL) found.add('wall')
    } else {
      found.add('hit')
    }
  }
  return [...found]
}
