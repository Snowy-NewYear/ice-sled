// 흔들리는 화살표·게이지 계산(swing.js) 자동 검사
import { test, expect } from 'vitest'
import { swingAngle, swingPower, timeForAngle, timeForPower } from '../swing.js'

test('화살표는 -25에서 시작해 800ms에 25까지 간다', () => {
  expect(swingAngle(0)).toBeCloseTo(-25)
  expect(swingAngle(400)).toBeCloseTo(0)
  expect(swingAngle(800)).toBeCloseTo(25)
  expect(swingAngle(1200)).toBeCloseTo(0)
})

test('화살표는 1600ms마다 되풀이된다', () => {
  expect(swingAngle(1600)).toBeCloseTo(swingAngle(0))
  expect(swingAngle(2000)).toBeCloseTo(swingAngle(400))
})

test('게이지는 0에서 시작해 600ms에 1, 1200ms에 다시 0', () => {
  expect(swingPower(0)).toBeCloseTo(0)
  expect(swingPower(300)).toBeCloseTo(0.5)
  expect(swingPower(600)).toBeCloseTo(1)
  expect(swingPower(1200)).toBeCloseTo(0)
})

test('원하는 값에서 멈추는 시간', () => {
  for (const a of [-25, -10, 0, 13.5, 25]) expect(swingAngle(timeForAngle(a))).toBeCloseTo(a)
  for (const p of [0, 0.3, 0.815, 1]) expect(swingPower(timeForPower(p))).toBeCloseTo(p)
})
