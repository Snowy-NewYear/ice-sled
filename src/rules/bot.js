// 컴퓨터 상대: 지금 얼음판을 보고 던질 각도와 힘을 고른다
// 이 파일도 화면을 모른다. 화면은 컴퓨터 차례에 chooseShot을 불러서 그 샷을 던진다.
//
// 방법: 여러 각도와 힘을 미리 던져 본다(simulate). 결과마다 점수를 매겨서 가장 좋은 샷을 고르고,
// 사람처럼 손이 약간 빗나가게 작은 흔들림을 더한다. 흔들림 크기가 곧 컴퓨터의 실력이다.
import { launch, simulate } from './physics.js'
import { inTarget, distanceToCenter, MAX_ANGLE, TARGET, SLED_RADIUS } from './sheet.js'

// 미리 던져 볼 후보 (두 번에 나눠 찾는다. 한 번에 촘촘히 다 해 보면 폰에서 화면이 멈춘다)
//  1) 넓게: 각도 2.5° 간격, 힘 0.5 ~ 1을 0.05 간격 (그보다 약하면 과녁까지 못 간다)
//  2) 좁게: 1)에서 가장 좋은 샷 둘레를 각도 0.5°, 힘 0.01 간격으로
const COARSE = { angleStep: 2.5, powerStep: 0.05 }
const FINE = { angleStep: 0.5, powerStep: 0.01, angleSpan: 1.25, powerSpan: 0.025 }
const POWER_MIN = 0.5
// 컴퓨터가 찾아보는 각도 범위 (사람은 ±40°까지 쏠 수 있다)
// 과녁을 아래로 내린 뒤(2026-12-21) 컴퓨터가 ±40° 끝에서 벽을 맞혀 넣는 샷만 골랐다. 그 샷은 빗나가도 각도가 ±40°에
// 막혀서 잘 들어가서, 컴퓨터가 너무 잘했다 (과녁 안 약 64%). 끝 10°를 빼서 예전 실력(약 30~35%)으로 맞췄다
const BOT_ANGLE = 30

// 빗나감 크기 (한 가지 실력): 각도 ±10°, 힘 ±0.15
// ("컴퓨터가 너무 잘한다"는 피드백으로 두 번 키웠다: ±2°·±0.03 → ±5°·±0.08 → 지금.
//  빈 얼음판에서 과녁에 넣는 비율 약 40%)
const BOT_MISS = { angle: 20, power: 0.3 }

// 대신 던지기(시간 초과·끊김·나가기)의 빗나감: "컴퓨터와 하기"보다 훨씬 약하게 던진다.
// 빈 얼음판에서 과녁에 넣는 비율을 10% 안팎으로 맞췄다 (시드 있는 무작위 200번 측정, 과녁을 내린 2026-12-21 다시 맞춤):
//   BOT_MISS 약 30%, STAND_IN_MISS(각도 ±20°, 힘 ±0.5: 빗나감 값의 절반이 양쪽으로 퍼진다) 약 10%
// (2026-12-22 과녁에 걸치기만 해도 안으로 치게 바꾼 뒤: BOT_MISS 약 37%, STAND_IN_MISS 약 11%. 사람도 똑같이 넓어져서 그대로 둠)
const STAND_IN_MISS = { angle: 40, power: 1 }

export { BOT_MISS, STAND_IN_MISS }

const clamp = (v, min, max) => Math.min(max, Math.max(min, v))

// 어떤 사람의 과녁 안 썰매 중 가장 가까운 거리 (없으면 과녁 바깥 원 거리보다 먼 값)
function bestDistance(sleds, owner) {
  const far = TARGET.rings[0] + SLED_RADIUS + 1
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
export function chooseShot(state, random = Math.random, miss = BOT_MISS) {
  const me = state.current
  // 1) 넓게 찾기
  let found = search(state, me,
    [-BOT_ANGLE, BOT_ANGLE, COARSE.angleStep], [POWER_MIN, 1, COARSE.powerStep],
    { shot: { angle: 0, power: 0.8 }, score: -Infinity })
  // 2) 가장 좋은 샷 둘레를 좁게 찾기
  const { angle: a, power: p } = found.shot
  found = search(state, me,
    [a - FINE.angleSpan, a + FINE.angleSpan, FINE.angleStep],
    [p - FINE.powerSpan, p + FINE.powerSpan, FINE.powerStep], found)
  const best = found.shot
  // 사람처럼 약간 빗나가게: random()이 0.5면 빗나감 0
  return {
    angle: clamp(best.angle + (random() - 0.5) * miss.angle, -MAX_ANGLE, MAX_ANGLE),
    power: clamp(best.power + (random() - 0.5) * miss.power, 0, 1),
  }
}

// 각도는 이미 정해졌을 때(힘 단계 시간 초과) 그 각도로 과녁에 넣을 힘만 고른다
export function choosePower(state, angle, random = Math.random, miss = STAND_IN_MISS) {
  const me = state.current
  const a = clamp(angle, -MAX_ANGLE, MAX_ANGLE)
  // 1) 넓게, 2) 좁게 (각도는 하나로 고정)
  let found = search(state, me, [a, a, 1], [POWER_MIN, 1, COARSE.powerStep],
    { shot: { angle: a, power: 0.8 }, score: -Infinity })
  const p = found.shot.power
  found = search(state, me, [a, a, 1],
    [p - FINE.powerSpan, p + FINE.powerSpan, FINE.powerStep], found)
  // 힘만 약간 빗나가게: random()이 0.5면 빗나감 0
  return clamp(found.shot.power + (random() - 0.5) * miss.power, 0, 1)
}
