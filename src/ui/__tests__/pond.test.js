import { describe, it, expect } from 'vitest'
import { POND, pondLayout } from '../pond.js'
import { SHEET, FALL_LINE, TARGET, START, SLED_RADIUS } from '../../rules/sheet.js'

describe('pondLayout: 화면 크기에 맞춘 배경과 얼음판 위치', () => {
  it('세로 화면(폰)은 폰용 그림을 높이에 꽉 맞추고, 양옆을 똑같이 자른다', () => {
    const L = pondLayout({ w: 390, h: 844 })
    expect(L.kind).toBe('mobile')
    expect(L.s).toBeCloseTo(844 / POND.mobile.h)
    expect(L.oy).toBeCloseTo(0)
    expect(L.ox).toBeCloseTo((390 - POND.mobile.w * L.s) / 2)
  })

  it('PC 창이 그림보다 납작하면 잘라도 되는 여백만큼만 키워서 양옆 빈 곳을 줄인다', () => {
    const box = { w: 2000, h: 1050 }
    const L = pondLayout(box)
    const bg = POND.pc
    expect(L.s).toBeGreaterThan(box.h / bg.h) // 높이에만 맞출 때보다 크다
    // 그림 위에서 잘린 만큼은 cropTop 이하, 아래에서 잘린 만큼은 cropBottom 이하
    expect(-L.oy / L.s).toBeLessThanOrEqual(bg.cropTop + 0.01)
    expect((L.oy + bg.h * L.s - box.h) / L.s).toBeLessThanOrEqual(bg.cropBottom + 0.01)
  })

  it('그림과 화면 비율이 같으면 꽉 차고 잘리지 않는다', () => {
    const L = pondLayout({ w: 1672, h: 941 })
    expect(L.s).toBeCloseTo(1)
    expect(L.ox).toBeCloseTo(0)
    expect(L.oy).toBeCloseTo(0)
  })

  it('어떤 PC 창 비율이어도 과녁 위쪽 끝과 출발 썰매는 화면 안에 있다', () => {
    for (const box of [{ w: 1280, h: 720 }, { w: 2000, h: 1050 }, { w: 1920, h: 900 }, { w: 2560, h: 900 }, { w: 1200, h: 1000 }]) {
      const L = pondLayout(box)
      const cell = L.lane.height / SHEET.height // 1칸의 화면 픽셀
      const targetTop = L.lane.top + (TARGET.y - TARGET.rings[0]) * cell
      const sledBottom = L.lane.top + (START.y + SLED_RADIUS) * cell
      expect(targetTop).toBeGreaterThanOrEqual(0)
      expect(sledBottom).toBeLessThanOrEqual(box.h + 0.01)
    }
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

  // 과녁을 내린 뒤(2026-12-21) 떨어지는 줄은 그림 속 얼음 끝보다 아래, 얼음 위에 있다 (그 위는 drawSheet가 어둡게 칠한다)
  it('두 그림 모두 썰매가 떨어지는 줄이 그림 속 얼음 끝(담장 아래)보다 아래, 얼음 위에 있다', () => {
    for (const bg of Object.values(POND)) {
      const fallLineInArt = bg.laneTop + (bg.laneW / SHEET.width) * FALL_LINE
      expect(fallLineInArt).toBeGreaterThan(bg.iceTop)
    }
  })
})
