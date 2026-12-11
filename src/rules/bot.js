// 컴퓨터 상대: 지금 얼음판을 보고 던질 각도와 힘을 고른다
// 이 파일도 화면을 모른다. 화면은 컴퓨터 차례에 chooseShot을 불러서 그 샷을 던진다.
//
// 방법: 여러 각도와 힘을 미리 던져 본다(simulate). 결과마다 점수를 매겨서 가장 좋은 샷을 고르고,
// 사람처럼 손이 약간 빗나가게 작은 흔들림을 더한다. 흔들림 크기가 곧 컴퓨터의 실력이다.
import { launch, simulate } from './physics.js'
import { inTarget, distanceToCenter, MAX_ANGLE, TARGET } from './sheet.js'

// 미리 던져 볼 후보 (두 번에 나눠 찾는다. 한 번에 촘촘히 다 해 보면 폰에서 화면이 멈춘다)
//  1) 넓게: 각도 2.5° 간격, 힘 0.5 ~ 1을 0.05 간격 (그보다 약하면 과녁까지 못 간다)
//  2) 좁게: 1)에서 가장 좋은 샷 둘레를 각도 0.5°, 힘 0.01 간격으로
const COARSE = { angleStep: 2.5, powerStep: 0.05 }
const FINE = { angleStep: 0.5, powerStep: 0.01, angleSpan: 1.25, powerSpan: 0.025 }
const POWER_MIN = 0.5

// 빗나감 크기 (한 가지 실력): 각도 ±6°, 힘 ±0.09
// ("컴퓨터가 너무 잘한다"는 피드백으로 ±2°·±0.03 → ±5°·±0.08 → ±10°·±0.15로 키웠고,
//  얼음길을 1.5배 늘린 뒤 같은 실력(빈 얼음판에서 과녁에 넣는 비율 약 40%)이 되게 줄였다)
const ANGLE_MISS = 12
const POWER_MISS = 0.18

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

// 각도·힘 범위 안의 후보를 모두 던져 보고 가장 좋은 샷과 점수를 돌려준다
function search(state, me, angles, powers, best) {
  for (let angle = angles[0]; angle <= angles[1] + 1e-9; angle += angles[2]) {
    for (let power = powers[0]; power <= powers[1] + 1e-9; power += powers[2]) {
      const shot = {
        angle: clamp(angle, -MAX_ANGLE, MAX_ANGLE),
        power: clamp(power, 0, 1),
      }
      const s = score(simulate([...state.sleds, launch(me, shot, 'try')]), me)
      if (s > best.score) best = { shot, score: s }
    }
  }
  return best
}

// 컴퓨터(state.current)가 던질 샷 { angle, power }을 고른다
export function chooseShot(state, random = Math.random) {
  const me = state.current
  // 1) 넓게 찾기
  let found = search(state, me,
    [-MAX_ANGLE, MAX_ANGLE, COARSE.angleStep], [POWER_MIN, 1, COARSE.powerStep],
    { shot: { angle: 0, power: 0.8 }, score: -Infinity })
  // 2) 가장 좋은 샷 둘레를 좁게 찾기
  const { angle: a, power: p } = found.shot
  found = search(state, me,
    [a - FINE.angleSpan, a + FINE.angleSpan, FINE.angleStep],
    [p - FINE.powerSpan, p + FINE.powerSpan, FINE.powerStep], found)
  const best = found.shot
  // 사람처럼 약간 빗나가게: random()이 0.5면 빗나감 0
  return {
    angle: clamp(best.angle + (random() - 0.5) * ANGLE_MISS, -MAX_ANGLE, MAX_ANGLE),
    power: clamp(best.power + (random() - 0.5) * POWER_MISS, 0, 1),
  }
}
