// 힘 가이드: "이 방향으로 이만큼 치면 과녁 정중앙에 멈춘다"는 힘을 계산한다
// 빈 얼음판에 썰매 하나만 던진다고 보고 계산한다 (벽 튕김은 넣고, 다른 썰매는 무시한다).
// 화면은 이 값으로 힘 게이지에 선을 긋는다.
import { launch, simulate } from './physics.js'
import { distanceToCenter } from './sheet.js'

// 그 각도·힘으로 던졌을 때 멈춘 자리와 과녁 중심의 거리 (판 밖으로 빠지면 무한대)
function missFor(angle, power) {
  const [s] = simulate([launch(0, { angle, power }, 'guide')])
  return s ? distanceToCenter(s) : Infinity
}

// from~to 사이를 step 간격으로 훑어서 가장 가까운 힘을 찾는다
function bestIn(angle, from, to, step, start) {
  let best = start
  for (let p = from; p <= to + 1e-9; p += step) {
    const power = Math.min(1, Math.max(0, p))
    const miss = missFor(angle, power)
    if (miss < best.miss) best = { power, miss }
  }
  return best
}

// angle(도)로 던질 때 과녁 중심에 가장 가깝게 멈추는 힘 (0~1)
export function guidePower(angle) {
  // 먼저 넓게 (0.3~1, 0.02 간격), 그다음 찾은 곳 앞뒤를 촘촘히 (0.002 간격)
  const coarse = bestIn(angle, 0.3, 1, 0.02, { power: 1, miss: Infinity })
  const fine = bestIn(angle, coarse.power - 0.02, coarse.power + 0.02, 0.002, coarse)
  return fine.power
}
