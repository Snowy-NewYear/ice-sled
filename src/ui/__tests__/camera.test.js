// 카메라 계산(camera.js) 자동 검사
import { test, expect } from 'vitest'
import { CAMERA_MS, behindView, overheadView, flyView, blendView, tiltFor, acceptsTap, followTarget, ease } from '../camera.js'
import { START } from '../../rules/sheet.js'

test('등 뒤 시점과 위 시점의 카메라 자리', () => {
  expect(behindView(50, 390)).toEqual({ pos: [50, 42, 448], look: [50, 0, 270] })
  expect(overheadView(40, 200)).toEqual({ pos: [40, 250, 230], look: [40, 0, 200] })
})

test('섞기 0%와 100%는 각 시점과 같다', () => {
  const a = behindView(50, 390)
  const b = overheadView(50, 200)
  expect(blendView(a, b, 0)).toEqual(a)
  expect(blendView(a, b, 1)).toEqual(b)
})

test('부드럽게 섞기: 0~1 밖은 자르고 가운데는 0.5', () => {
  expect(ease(-1)).toBe(0)
  expect(ease(2)).toBe(1)
  expect(ease(0.5)).toBe(0.5)
})

test('길 훑기는 끝에서 출발점 등 뒤 시점이 된다', () => {
  expect(flyView(1)).toEqual(behindView(START.x, START.y))
  expect(flyView(0)).toEqual({ pos: [50, 120, START.y + 80], look: [50, 0, START.y - 90] })
})

test('캐릭터 기울기: 등 뒤에서는 세우고 위에서는 눕힌다', () => {
  expect(tiltFor(behindView(50, 390))).toBe(0)
  expect(tiltFor(overheadView(50, 200))).toBe(1)
  const mid = tiltFor(blendView(behindView(50, 390), overheadView(50, 390), 0.5))
  expect(mid).toBeGreaterThan(0)
  expect(mid).toBeLessThan(1)
})

test('탭은 길 훑기(건너뛰기)와 조준 때만 받는다', () => {
  for (const s of ['push', 'toTop', 'follow', 'result', 'toBehind']) expect(acceptsTap(s)).toBe(false)
  expect(acceptsTap('aim')).toBe(true)
  expect(acceptsTap('fly')).toBe(true)
})

test('따라가던 썰매가 사라지면 마지막 자리에 멈춘다', () => {
  expect(followTarget({ x: 40, y: 10 }, undefined)).toEqual({ x: 40, y: 10 })
  expect(followTarget({ x: 40, y: 10 }, { x: 42, y: 8, vx: 1 })).toEqual({ x: 42, y: 8 })
})

test('길 훑기는 처음 1초 동안 멈춰 있다가 움직인다', () => {
  const hold = 1000 / CAMERA_MS.fly
  expect(flyView(hold * 0.5)).toEqual(flyView(0))
  expect(flyView(hold)).toEqual(flyView(0))
  expect(flyView(hold + 0.05)).not.toEqual(flyView(0))
})
