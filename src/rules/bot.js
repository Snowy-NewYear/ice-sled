// 컴퓨터 상대: 지금 얼음판을 보고 던질 각도와 힘을 고른다
// 이 파일도 화면을 모른다. 화면은 컴퓨터 차례에 chooseShot을 불러서 그 샷을 던진다.
//
// 방법: 여러 각도와 힘을 미리 던져 본다(simulate). 결과마다 점수를 매겨서 가장 좋은 샷을 고르고,
// 사람처럼 손이 약간 빗나가게 작은 흔들림을 더한다. 흔들림 크기가 곧 컴퓨터의 실력이다.
import { launch, simulate } from './physics.js'
import { inTarget, distanceToCenter, MAX_ANGLE, TARGET } from './sheet.js'

// 미리 던져 볼 후보: 각도 1° 간격, 힘 0.5 ~ 1을 0.02 간격 (그보다 약하면 과녁까지 못 간다)
const ANGLE_STEP = 1
const POWER_MIN = 0.5
const POWER_STEP = 0.02

// 빗나감 크기 (한 가지 실력): 각도 ±2°, 힘 ±0.03
const ANGLE_MISS = 4
const POWER_MISS = 0.06

const clamp = (v, min, max) => Math.min(max, Math.max(min, v))

// 어떤 사람의 과녁 안 썰매 중 가장 가까운 거리 (없으면 과녁 바깥 원 거리보다 먼 값)
function bestDistance(sleds, owner) {
  const far = TARGET.rings[0] + 1
  return sleds
    .filter((s) => s.owner === owner && inTarget(s))
    .reduce((best, s) => Math.min(best, distanceToCenter(s)), far)
}

// 던지고 난 얼음판의 점수: 높을수록 컴퓨터(me)에게 좋다
function score(sleds, me) {
  const mine = bestDistance(sleds, me)
  const theirs = bestDistance(sleds, 1 - me)
  // 내가 가장 가까우면: 상대보다 많이 앞설수록, 중앙에 가까울수록 좋다
  if (mine < theirs) return 1000 + (theirs - mine) - mine
  // 상대가 가장 가까우면: 상대 썰매가 중앙에서 멀어질수록 덜 나쁘다
  if (theirs < mine) return -1000 + theirs
  // 둘 다 과녁 밖
  return 0
}

// 컴퓨터(state.current)가 던질 샷 { angle, power }을 고른다
export function chooseShot(state, random = Math.random) {
  const me = state.current
  let best = { angle: 0, power: 0.8 }
  let bestScore = -Infinity
  for (let angle = -MAX_ANGLE; angle <= MAX_ANGLE; angle += ANGLE_STEP) {
    for (let power = POWER_MIN; power <= 1 + 1e-9; power += POWER_STEP) {
      const result = simulate([...state.sleds, launch(me, { angle, power }, 'try')])
      const s = score(result, me)
      if (s > bestScore) {
        bestScore = s
        best = { angle, power }
      }
    }
  }
  // 사람처럼 약간 빗나가게: random()이 0.5면 빗나감 0
  return {
    angle: clamp(best.angle + (random() - 0.5) * ANGLE_MISS, -MAX_ANGLE, MAX_ANGLE),
    power: clamp(best.power + (random() - 0.5) * POWER_MISS, 0, 1),
  }
}
