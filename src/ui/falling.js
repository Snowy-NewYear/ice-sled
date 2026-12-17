// 떨어지는 썰매 효과: 규칙에서 빠진 썰매를 그 자리에서 잠깐(FALL_MS) 작아지며 사라지게 보여 준다.
// 규칙(rules/physics.js)에서는 썰매가 떨어지는 줄을 넘는 순간 이미 빠졌다. 이 파일은 "보이는 모습"만 만든다.
// 효과는 시각(ms)으로 끝나기 때문에, 그 사이에 썰매가 다 멈추거나 차례가 바뀌어도 끝까지 사라진다 (잔상이 남지 않는다).

// 작아지며 사라지는 데 걸리는 시간(ms)
export const FALL_MS = 300

// 한 걸음 전(before)에는 있었는데 후(after)에는 없는 썰매 = 이번 걸음에 떨어진 썰매
// now: 지금 시각(ms). 돌려주는 값: 떨어지는 효과 목록 [{ owner, x, y, vx, vy, at }]
export function newlyFallen(before, after, now) {
  const left = new Set(after.map((s) => s.id))
  return before
    .filter((s) => !left.has(s.id))
    .map((s) => ({ owner: s.owner, x: s.x, y: s.y, vx: s.vx, vy: s.vy, at: now }))
}

// 떨어지는 효과 하나의 지금 모습. 끝났으면 null
// k: 1이면 원래 크기, 0이면 다 사라짐. 사라지는 동안 하던 방향으로 조금 더 미끄러진다
export function fallingFrame(f, now) {
  const t = (now - f.at) / FALL_MS
  if (t >= 1) return null
  const sec = Math.max(0, now - f.at) / 1000
  return { owner: f.owner, x: f.x + f.vx * sec * 0.5, y: f.y + f.vy * sec * 0.5, k: 1 - Math.max(0, t) }
}

// 효과 목록에서 지금 그릴 모습만 골라 준다 (끝난 것은 빠진다)
export function fallingFrames(list, now) {
  return list.map((f) => fallingFrame(f, now)).filter(Boolean)
}

// 끝난 효과를 목록에서 지운다
export function pruneFalling(list, now) {
  return list.filter((f) => now - f.at < FALL_MS)
}
