// "내 쪽에서 보기": 서버는 자리 0·1로 말하지만, 화면에서는 내가 항상 자리 0(빨강)이어야 한다.
// 내 자리가 1이면 자리 0과 1을 맞바꾼 새 view를 만든다. 원래 view는 건드리지 않는다.

// 자리 번호를 맞바꾼다 (null은 그대로)
export const swapSeat = (p) => (p === null || p === undefined ? p : 1 - p)

// 한 쌍 [자리0, 자리1]의 순서를 뒤집은 새 배열
const swapPair = (pair) => [pair[1], pair[0]]

// owner가 든 썰매 목록의 owner를 맞바꾼 새 목록
const swapSleds = (sleds) => sleds.map((s) => ({ ...s, owner: swapSeat(s.owner) }))

export function mySide(view, mySeat) {
  if (mySeat !== 1) return view
  const out = { ...view }
  if (view.match) {
    const m = view.match
    out.match = {
      ...m,
      wins: swapPair(m.wins),
      left: swapPair(m.left),
      current: swapSeat(m.current),
      first: swapSeat(m.first),
      winner: swapSeat(m.winner),
      sleds: swapSleds(m.sleds),
      history: m.history.map((h) => ({ ...h, winner: swapSeat(h.winner) })),
    }
  }
  if (view.seats) out.seats = swapPair(view.seats).map((s) => ({ ...s }))
  if (view.wears) out.wears = swapPair(view.wears)
  if (view.lastThrow) {
    const t = view.lastThrow
    out.lastThrow = {
      ...t,
      owner: swapSeat(t.owner),
      before: swapSleds(t.before),
      after: swapSleds(t.after),
    }
  }
  return out
}
