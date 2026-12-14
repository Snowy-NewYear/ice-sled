// 흔들리는 화살표·게이지 계산(swing.js) 자동 검사
import { test, expect } from 'vitest'
import { swingAngle, swingPower, timeForAngle, timeForPower } from '../swing.js'

test('화살표는 -40에서 시작해 1000ms에 40까지 간다', () => {
  expect(swingAngle(0)).toBeCloseTo(-40)
  expect(swingAngle(500)).toBeCloseTo(0)
  expect(swingAngle(1000)).toBeCloseTo(40)
  expect(swingAngle(1500)).toBeCloseTo(0)
})

test('화살표는 2000ms마다 되풀이된다', () => {
  expect(swingAngle(2000)).toBeCloseTo(swingAngle(0))
  expect(swingAngle(2400)).toBeCloseTo(swingAngle(400))
})

test('게이지는 0에서 시작해 600ms에 1, 1200ms에 다시 0', () => {
  expect(swingPower(0)).toBeCloseTo(0)
  expect(swingPower(300)).toBeCloseTo(0.5)
  expect(swingPower(600)).toBeCloseTo(1)
  expect(swingPower(1200)).toBeCloseTo(0)
})

test('원하는 값에서 멈추는 시간', () => {
  for (const a of [-40, -10, 0, 13.5, 40]) expect(swingAngle(timeForAngle(a))).toBeCloseTo(a)
  for (const p of [0, 0.3, 0.815, 1]) expect(swingPower(timeForPower(p))).toBeCloseTo(p)
})
