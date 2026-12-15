// 연못 배경 그림(public/art/bg-mobile.webp, bg-pc.webp)과 그 위에 얼음판을 놓을 자리
// 세로 화면(폰)은 폰용 그림, 가로 화면(PC)은 PC용 그림을 화면 높이에 꼭 맞춰 깐다 (위아래는 절대 안 잘린다).
// 얼음판(캔버스)은 그림 속 가운데 얼음 길 위에 겹친다. 썰매 계산(rules/)은 그대로이고, 그리는 위치만 정한다.

import { SHEET } from '../rules/sheet.js'

// 그림 크기와 얼음 길 안쪽 위치 (그림 픽셀). laneX·laneW: 양쪽 기둥 사이 얼음, laneTop: 얼음판 맨 위
// 얼음판 높이는 laneW × 4.2 (썰매 판 100:420). iceTop: 그림 속 담장 아래, 얼음이 시작하는 줄 (썰매는 여기서 사라진다)
// PC 그림은 얼음 길이 조금 짧아서 맨 위(과녁 위쪽 빈 곳)를 담장에 겹치게 laneTop = 0
export const POND = {
  mobile: { src: 'art/bg-mobile.webp', w: 941, h: 1672, laneX: 308, laneW: 325, laneTop: 220, iceTop: 220 },
  pc: { src: 'art/bg-pc.webp', w: 1672, h: 941, laneX: 717, laneW: 232, laneTop: 0, iceTop: 46 },
}

// 화면(상자) 크기 { w, h } → 어떤 그림을 얼마나 키워서 어디에 깔지, 얼음판은 어디에 놓을지
// s: 그림 1픽셀이 화면에서 몇 픽셀인지, ox·oy: 그림 왼쪽 위가 화면에서 어디인지
export function pondLayout(box) {
  const kind = box.w > box.h ? 'pc' : 'mobile'
  const bg = POND[kind]
  // 그림 높이를 화면 높이에 꼭 맞춘다: 위(과녁)·아래(출발 썰매)가 잘리지 않게.
  // 화면이 그림보다 좁으면 양옆이 잘리고, 더 넓으면(PC 창이 납작할 때) 양옆에 눈밭 색이 남는다
  const s = box.h / bg.h
  const ox = (box.w - bg.w * s) / 2
  const oy = (box.h - bg.h * s) / 2
  const lane = {
    left: ox + bg.laneX * s,
    top: oy + bg.laneTop * s,
    width: bg.laneW * s,
    height: ((bg.laneW * SHEET.height) / SHEET.width) * s,
  }
  // 얼음 끝 줄을 얼음판 칸 단위로 (폰 0칸, PC 약 20칸)
  const iceTop = ((bg.iceTop - bg.laneTop) / bg.laneW) * SHEET.width
  return { kind, bg, s, ox, oy, lane, iceTop }
}
