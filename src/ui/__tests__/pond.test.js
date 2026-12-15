import { describe, it, expect } from 'vitest'
import { POND, pondLayout } from '../pond.js'
import { SHEET } from '../../rules/sheet.js'

describe('pondLayout: 화면 크기에 맞춘 배경과 얼음판 위치', () => {
  it('세로 화면(폰)은 폰용 그림을 높이에 꽉 맞추고, 양옆을 똑같이 자른다', () => {
    const L = pondLayout({ w: 390, h: 844 })
    expect(L.kind).toBe('mobile')
    expect(L.s).toBeCloseTo(844 / POND.mobile.h)
    expect(L.oy).toBeCloseTo(0)
    expect(L.ox).toBeCloseTo((390 - POND.mobile.w * L.s) / 2)
  })

  it('PC 창이 그림보다 납작해도(2:1) 위아래는 잘리지 않는다', () => {
    const L = pondLayout({ w: 1600, h: 800 })
    expect(L.oy).toBeCloseTo(0)
    expect(L.bg.h * L.s).toBeCloseTo(800)
    expect(L.ox).toBeGreaterThan(0) // 양옆에 눈밭 색이 남는다
  })

  it('가로 화면(PC)은 PC용 그림을 쓴다', () => {
    expect(pondLayout({ w: 1280, h: 720 }).kind).toBe('pc')
  })

  it('얼음판은 그림 속 얼음 길 위치에 놓이고, 가로세로 비율은 썰매 판(100:420)과 같다', () => {
    const L = pondLayout({ w: 390, h: 844 })
    const bg = POND.mobile
    expect(L.lane.left).toBeCloseTo(L.ox + bg.laneX * L.s)
    expect(L.lane.top).toBeCloseTo(L.oy + bg.laneTop * L.s)
    expect(L.lane.width).toBeCloseTo(bg.laneW * L.s)
    expect(L.lane.height / L.lane.width).toBeCloseTo(SHEET.height / SHEET.width)
  })

  it('두 그림 모두 출발 자리 썰매가 그림 안에 들어온다', () => {
    for (const bg of Object.values(POND)) {
      const sledBottom = bg.laneTop + (bg.laneW / SHEET.width) * (390 + 8) // START.y + SLED_RADIUS
      expect(sledBottom).toBeLessThanOrEqual(bg.h)
    }
  })

  it('얼음 끝 줄: 폰은 얼음판 맨 위(0칸), PC는 담장 아래(과녁 위쪽 끝 20칸보다 위)', () => {
    expect(pondLayout({ w: 390, h: 844 }).iceTop).toBe(0)
    const pc = pondLayout({ w: 1280, h: 720 }).iceTop
    expect(pc).toBeGreaterThan(0)
    expect(pc).toBeLessThan(20)
  })
})
