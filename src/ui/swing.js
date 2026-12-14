// 흔들리는 화살표와 힘 게이지 계산 (골프 게임처럼 타이밍을 맞추는 조작)
// 시간(ms)을 넣으면 그 순간의 각도·힘을 돌려준다. 일정한 속도로 왔다 갔다 한다(삼각파).
import { MAX_ANGLE } from '../rules/sheet.js'

// 화살표 한 번 왕복 시간: -40° → 40° → -40°
// (각도를 25°에서 40°로 늘리면서 1600ms → 2560ms, "약간 빨라도 된다"는 피드백으로 → 2000ms)
export const ANGLE_PERIOD = 2000
// 게이지 한 번 왕복 시간: 0 → 1 → 0
export const POWER_PERIOD = 1200

// 0 → 1 → 0으로 오가는 값 (period마다 되풀이)
function triangle(ms, period) {
  const t = (((ms % period) + period) % period) / period // 0 ~ 1
  return t < 0.5 ? t * 2 : 2 - t * 2
}

// 지금 화살표 각도 (도)
export const swingAngle = (ms) => -MAX_ANGLE + triangle(ms, ANGLE_PERIOD) * 2 * MAX_ANGLE

// 지금 게이지 힘 (0 ~ 1)
export const swingPower = (ms) => triangle(ms, POWER_PERIOD)

// 화살표가 angle을 가리키는 시간 (올라가는 첫 반쪽). 컴퓨터 차례에 화살표를 그 각도에 세울 때 쓴다
export const timeForAngle = (angle) => ((angle + MAX_ANGLE) / (2 * MAX_ANGLE)) * (ANGLE_PERIOD / 2)

// 게이지가 power를 가리키는 시간 (올라가는 첫 반쪽)
export const timeForPower = (power) => power * (POWER_PERIOD / 2)
