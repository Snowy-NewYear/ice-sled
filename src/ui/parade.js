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
