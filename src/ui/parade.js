// "서버에 연결하는 중" 화면의 썰매 행렬 계산 (그리기는 SledParade.jsx)
// 썰매가 왼쪽·오른쪽·위·아래 중 한쪽에서 나타나 반대편으로 미끄러져 사라진다.
// 그림은 눈꽃마을 연못의 옆모습 썰매(public/art/parade-sleds.png)와 4방향 동물(public/art/parade-animals.png)
// (사용자 요청 2026-12-18: "양옆위아래 중에 랜덤으로 동물들이 썰매 타고 등장")

import { ANIMALS } from '../net/character.js'

// 동물 그림 묶음의 칸 순서: 앞모습(아래로 감), 왼쪽, 오른쪽, 뒷모습(위로 감)
export const FACES = { down: 0, left: 1, right: 2, up: 3 }
export const DIRECTIONS = ['left', 'right', 'up', 'down']
export const SLED_COLORS = 5 // 썰매 그림 수 (좌석 색이 다른 썰매)
export const SLED_W = 34
export const SLED_H = 16
const MARGIN = 24 // 화면 밖에서 나타나고 사라지도록 이만큼 바깥에서 시작·끝
const SPEED = [70, 110] // 초당 이동 칸 수 (그림 픽셀 기준, 랜덤)

// 썰매 하나를 만든다. w, h: 그림 픽셀 기준 화면 크기, animal: 타는 동물(없으면 랜덤)
// random: 0~1 숫자를 주는 함수 (테스트에서는 정해진 숫자)
export function makeSled(w, h, random = Math.random, animal = null) {
  const dir = DIRECTIONS[Math.floor(random() * DIRECTIONS.length)]
  const pick = (min, max) => min + random() * (max - min)
  // 지나가는 줄: 가장자리에 너무 붙지 않게 10%~90% 안에서
  const lane = dir === 'left' || dir === 'right' ? Math.round(pick(h * 0.1, h * 0.9)) : Math.round(pick(w * 0.1, w * 0.9))
  const speed = pick(SPEED[0], SPEED[1])
  const who = animal ?? ANIMALS[Math.floor(random() * ANIMALS.length)]
  const sled = Math.floor(random() * SLED_COLORS)
  let from, to
  if (dir === 'right') [from, to] = [{ x: -MARGIN, y: lane }, { x: w + MARGIN, y: lane }]
  else if (dir === 'left') [from, to] = [{ x: w + MARGIN, y: lane }, { x: -MARGIN, y: lane }]
  else if (dir === 'down') [from, to] = [{ x: lane, y: -MARGIN }, { x: lane, y: h + MARGIN }]
  else [from, to] = [{ x: lane, y: h + MARGIN }, { x: lane, y: -MARGIN }]
  const distance = Math.hypot(to.x - from.x, to.y - from.y)
  return { dir, from, to, animal: who, sled, duration: distance / speed, age: 0 }
}

// 지금 위치 (age초가 지났을 때). 끝까지 갔으면 done
export function sledAt(s) {
  const k = Math.min(1, s.age / s.duration)
  return { x: s.from.x + (s.to.x - s.from.x) * k, y: s.from.y + (s.to.y - s.from.y) * k, done: k >= 1 }
}

// 다음 썰매가 나올 때까지 기다리는 시간 (초): 0.7~1.3초
export function nextGap(random = Math.random) {
  return 0.7 + random() * 0.6
}

// ── 썰매끼리 부딪히지 않게 (사용자 피드백 2026-12-18: "위에서 오는 애랑 옆으로 가는 애가 겹쳐 보임") ──
// 썰매+동물 그림이 차지하는 칸: 가운데 기준 가로 34칸, 세로 38칸 (동물 머리 ~ 썰매 바닥)
const BOX_W = SLED_W
const BOX_H = 38
const STEP = 0.05 // 미래를 0.05초 간격으로 미리 따져 본다

// 두 썰매가 앞으로 지나가는 동안 한 번이라도 그림이 겹치는가 (pad: 이만큼 떨어져 있어도 겹친 것으로 친다)
export function crashes(a, b, pad = 6) {
  const left = Math.min(a.duration - a.age, b.duration - b.age) // 둘 다 화면에 있는 동안만
  for (let t = 0; t <= left; t += STEP) {
    const p = sledAt({ ...a, age: a.age + t })
    const q = sledAt({ ...b, age: b.age + t })
    if (Math.abs(p.x - q.x) < BOX_W + pad && Math.abs(p.y - q.y) < BOX_H + pad) return true
  }
  return false
}

// 지금 지나가는 썰매들(list)과 부딪히지 않는 새 썰매를 고른다.
// 몇 번 다시 뽑아도 모두 부딪히면 null (이번에는 내보내지 않고 잠깐 기다린다)
export function pickSled(w, h, list, random = Math.random, animal = null, tries = 8) {
  for (let i = 0; i < tries; i++) {
    const s = makeSled(w, h, random, animal)
    if (!list.some((o) => crashes(s, o))) return s
  }
  return null
}
