// 연못 배경 그림(public/art/bg-mobile.webp, bg-pc.webp)과 그 위에 얼음판을 놓을 자리
// 세로 화면(폰)은 폰용 그림, 가로 화면(PC)은 PC용 그림을 깐다. 과녁과 출발 썰매는 절대 안 잘린다.
// 얼음판(캔버스)은 그림 속 가운데 얼음 길 위에 겹친다. 썰매 계산(rules/)은 그대로이고, 그리는 위치만 정한다.

import { SHEET, START } from '../rules/sheet.js'

// 그림 크기와 얼음 길 안쪽 위치 (그림 픽셀). laneX·laneW: 양쪽 기둥 사이 얼음, laneTop: 얼음판 맨 위(0칸)
// 얼음판 높이는 laneW × 4.2 (썰매 판 100:420). iceTop: 그림 속 담장 아래, 얼음이 시작하는 줄.
// 썰매가 떨어지는 줄(rules/sheet.js의 FALL_LINE, 20칸)이 그림의 iceTop에 오도록 laneTop을 정했다.
// 그래서 판 맨 위 0~20칸(과녁 위쪽)은 담장에 겹치지만, 썰매는 거기 들어가기 전에 빠진다.
// cropTop·cropBottom: 화면이 그림보다 옆으로 넓을 때 잘라도 되는 위·아래 여백 (그림 픽셀).
//   PC는 담장 윗부분(점수판이 얹히는 곳)과 출발 썰매 아래 가장자리만 잘라도 된다. 폰은 자르지 않는다.
export const POND = {
  mobile: { src: 'art/bg-mobile.webp', w: 941, h: 1672, laneX: 308, laneW: 325, laneTop: 155, iceTop: 220, cropTop: 0, cropBottom: 0 },
  pc: { src: 'art/bg-pc.webp', w: 1672, h: 941, laneX: 717, laneW: 232, laneTop: 0, iceTop: 46, cropTop: 28, cropBottom: 8 },
}

// 화면(상자) 크기 { w, h } → 어떤 그림을 얼마나 키워서 어디에 깔지, 얼음판은 어디에 놓을지
// s: 그림 1픽셀이 화면에서 몇 픽셀인지, ox·oy: 그림 왼쪽 위가 화면에서 어디인지
export function pondLayout(box) {
  const kind = box.w > box.h ? 'pc' : 'mobile'
  const bg = POND[kind]
  // 기본: 그림 높이를 화면 높이에 맞춘다 (과녁·출발 썰매가 잘리지 않게)
  // 화면이 그림보다 옆으로 넓으면 양옆을 채우려고 더 키우되, 잘라도 되는 위·아래 여백(cropTop·cropBottom)까지만 키운다.
  // 그래도 양옆이 남으면(아주 납작한 창) PondSheet가 흐리게 늘린 배경으로 채운다
  const fit = box.h / bg.h
  const fill = box.w / bg.w
  const maxS = box.h / (bg.h - bg.cropTop - bg.cropBottom)
  const s = Math.max(fit, Math.min(fill, maxS))
  const ox = (box.w - bg.w * s) / 2
  // 넘친 높이는 잘라도 되는 여백 비율대로 위·아래에서 나눠 자른다 (여백이 없으면 가운데 맞춤)
  const extra = bg.h * s - box.h
  const cropSum = bg.cropTop + bg.cropBottom
  const oy = cropSum > 0 ? -extra * (bg.cropTop / cropSum) : -extra / 2
  const lane = {
    left: ox + bg.laneX * s,
    top: oy + bg.laneTop * s,
    width: bg.laneW * s,
    height: ((bg.laneW * SHEET.height) / SHEET.width) * s,
  }
  return { kind, bg, s, ox, oy, lane }
}

// 얼음 길 양옆에서 기다리는 썰매(캐릭터 얼굴) 칸의 크기와 자리. L: pondLayout의 결과
// size: 얼굴 크기, pad: 칸 위아래 안쪽 여백 (App.css의 .lane-left와 같게), bottom: 칸의 아래 끝
// centers: [왼쪽, 오른쪽] 칸의 가운데. fullTop: 세 개가 다 있을 때 칸의 위 끝
// (사용자 결정 2026-12-26: 많이 크게. PC 64, 휴대폰 48. 눕힌 휴대폰처럼 얼음 길이 좁으면 PC 모양이어도 48)
export function waitingLayout(L) {
  const right = L.lane.left + L.lane.width
  const pc = L.kind === 'pc'
  const small = !pc || L.lane.width < 124
  const size = small ? 48 : 64
  const pad = pc ? 6 : 5
  const gap = 24 + size / 2 + 5 // PC: 울타리와 24 떨어진 칸의 가운데까지 (칸의 좌우 여백 5)
  const boxW = L.ox * 2 + L.bg.w * L.s // 화면 너비
  const bottom = pc ? L.lane.top + (START.y + 8) * (L.lane.width / SHEET.width) : L.lane.top + L.lane.height
  return {
    size,
    pad,
    bottom,
    small,
    centers: pc ? [L.lane.left - gap, right + gap] : [L.lane.left / 2, (right + boxW) / 2],
    fullTop: bottom - (size * 3 + 4 + pad * 2),
  }
}
