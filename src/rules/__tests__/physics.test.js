// 썰매 움직임(physics.js)과 얼음판 숫자(sheet.js) 자동 검사
import { test, expect } from 'vitest'
import { launch, step, isSettled } from '../physics.js'
import { SLED_RADIUS, SHEET, MAX_SPEED, START, inTarget } from '../sheet.js'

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
  expect(Math.abs(final[0].y - (START.y - (0.6 * MAX_SPEED) ** 2 / 60))).toBeLessThan(1)
  expect(isSettled(final)).toBe(true)
})

test('최대 힘으로 곧게 던지면 위쪽 끝으로 떨어져 사라진다', () => {
  const { final } = run([launch(0, { angle: 0, power: 1 }, 'a')], 10)
  expect(final).toHaveLength(0)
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
  const { final } = run([sled({ x: 50, y: SHEET.height - 20, vy: 60 })], 1) // 아래벽 20칸 앞에서 아래로
  expect(final).toHaveLength(1)
  expect(final[0].y).toBeLessThanOrEqual(SHEET.height - SLED_RADIUS)
  expect(final[0].vy).toBeLessThanOrEqual(0)
})

test('각도와 힘은 범위로 잘린다', () => {
  const s = launch(0, { angle: 90, power: 2 }, 'a')
  expect(Math.hypot(s.vx, s.vy)).toBeCloseTo(MAX_SPEED, 5)
  expect((Math.atan2(s.vx, -s.vy) * 180) / Math.PI).toBeCloseTo(25, 5)
})

test('step은 입력 배열을 바꾸지 않는다', () => {
  const before = [sled({ x: 50, y: 300, vy: -50 })]
  const copy = structuredClone(before)
  step(before)
  expect(before).toEqual(copy)
})

test('과녁 안 판정은 바깥 원(반지름 50)까지', () => {
  expect(inTarget({ x: 50, y: 70 })).toBe(true)
  expect(inTarget({ x: 50, y: 120 })).toBe(true)
  expect(inTarget({ x: 50, y: 121 })).toBe(false)
})
