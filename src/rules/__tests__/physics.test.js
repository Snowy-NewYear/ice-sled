// 썰매 움직임(physics.js)과 얼음판 숫자(sheet.js) 자동 검사
import { test, expect } from 'vitest'
import { launch, step, isSettled, simulate, simulateTimed } from '../physics.js'
import { SLED_RADIUS, SHEET, MAX_SPEED, MAX_ANGLE, DT, FALL_LINE, TARGET, inTarget } from '../sheet.js'

// 정해진 시간(초)만큼 step을 반복한다. 매 걸음 결과를 기록해서 돌려준다
function run(sleds, seconds) {
  const frames = []
  let now = sleds
  for (let i = 0; i < seconds * 120; i++) {
    now = step(now)
    frames.push(now)
  }
  return { final: now, frames }
}

// 테스트용 썰매 하나 만들기
const sled = (props) => ({ id: 'a', owner: 0, vx: 0, vy: 0, ...props })

test('곧게 던지면 계산한 거리만큼 가서 멈춘다', () => {
  const { final } = run([launch(0, { angle: 0, power: 0.6 }, 'a')], 10)
  expect(final).toHaveLength(1)
  expect(final[0].x).toBeCloseTo(50, 5)
  expect(Math.abs(final[0].y - (390 - (0.6 * 170) ** 2 / 60))).toBeLessThan(1)
  expect(isSettled(final)).toBe(true)
})

test('최대 힘으로 곧게 던지면 위쪽 끝으로 떨어져 사라진다', () => {
  const { final } = run([launch(0, { angle: 0, power: 1 }, 'a')], 10)
  expect(final).toHaveLength(0)
})

test('떨어지는 줄은 과녁 바깥 원의 위쪽 끝(40칸)이다', () => {
  expect(FALL_LINE).toBe(TARGET.y - TARGET.rings[0])
  expect(FALL_LINE).toBe(40)
})

test('가운데가 떨어지는 줄을 넘으면 바로 빠지고, 줄 안쪽에 멈추면 남는다', () => {
  // 줄 바로 바깥(19.9칸)으로 넘어가는 썰매: 빠진다
  expect(step([sled({ x: 50, y: FALL_LINE + 0.1, vy: -30 })])).toHaveLength(0)
  // 줄 바로 안쪽(21칸)에 멈춰 있는 썰매: 그대로 남는다 (반쯤 걸친 채로 남는 썰매는 없다)
  expect(step([sled({ x: 50, y: FALL_LINE + 1 })])).toHaveLength(1)
})

test('멈춘 썰매는 언제나 떨어지는 줄 안쪽에 있다', () => {
  for (let power = 0.5; power <= 1; power += 0.02) {
    for (const s of simulate([launch(0, { angle: 0, power }, 'a')])) expect(s.y).toBeGreaterThanOrEqual(FALL_LINE)
  }
})

test('옆벽에 맞으면 튕겨 나온다', () => {
  const { frames } = run([launch(0, { angle: 25, power: 0.9 }, 'a')], 6)
  let flipped = false
  let lastVx = frames[0][0].vx
  for (const f of frames) {
    if (f.length === 0) break
    expect(f[0].x).toBeGreaterThanOrEqual(SLED_RADIUS)
    expect(f[0].x).toBeLessThanOrEqual(SHEET.width - SLED_RADIUS)
    if (lastVx > 0 && f[0].vx < 0) flipped = true
    lastVx = f[0].vx
  }
  expect(flipped).toBe(true)
})

test('벽에 튕기면 속도가 줄어든다', () => {
  let now = [sled({ x: 94, y: 200, vx: 50 })]
  while (now[0].vx > 0) now = step(now)
  expect(Math.abs(Math.abs(now[0].vx) - 35)).toBeLessThan(2)
})

test('아래벽에서도 튕긴다', () => {
  const { final } = run([sled({ x: 50, y: 400, vy: 60 })], 1)
  expect(final).toHaveLength(1)
  expect(final[0].y).toBeLessThanOrEqual(SHEET.height - SLED_RADIUS)
  expect(final[0].vy).toBeLessThanOrEqual(0)
})

test('각도와 힘은 범위로 잘린다', () => {
  const s = launch(0, { angle: 90, power: 2 }, 'a')
  expect(Math.hypot(s.vx, s.vy)).toBeCloseTo(MAX_SPEED, 5)
  expect((Math.atan2(s.vx, -s.vy) * 180) / Math.PI).toBeCloseTo(MAX_ANGLE, 5)
})

test('step은 입력 배열을 바꾸지 않는다', () => {
  const before = [sled({ x: 50, y: 300, vy: -50 })]
  const copy = structuredClone(before)
  step(before)
  expect(before).toEqual(copy)
})

test('과녁 안 판정은 바깥 원(반지름 50)까지', () => {
  expect(inTarget({ x: 50, y: TARGET.y })).toBe(true)
  // 썰매가 바깥 원에 조금이라도 걸치면 안 (가운데 점이 원 밖이어도 썰매 반지름만큼은 봐준다)
  expect(inTarget({ x: 50, y: TARGET.y + 50 + SLED_RADIUS })).toBe(true)
  expect(inTarget({ x: 50, y: TARGET.y + 51 + SLED_RADIUS })).toBe(false)
})

test('simulateTimed: 멈춘 썰매 자리는 simulate와 같고, 걸린 시간은 걸음 수 x DT', () => {
  const input = [launch(0, { angle: 0, power: 0.8 }, 'a'), sled({ id: 'b', owner: 1, x: 50, y: 40 })]
  const timed = simulateTimed(input)
  expect(timed.sleds).toEqual(simulate(input))
  expect(timed.seconds).toBeGreaterThan(0)
  expect(Math.abs(timed.seconds / DT - Math.round(timed.seconds / DT))).toBeLessThan(1e-9)
})

test('simulateTimed: 이미 멈춘 썰매뿐이면 0초', () => {
  expect(simulateTimed([sled({ x: 50, y: 70 })]).seconds).toBe(0)
})
