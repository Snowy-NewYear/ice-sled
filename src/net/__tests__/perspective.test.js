import { describe, it, expect } from 'vitest'
import { mySide, swapSeat } from '../perspective.js'

const makeView = () => ({
  match: {
    phase: 'aim', round: 2, wins: [1, 0], left: [2, 3], first: 0, current: 1, winner: null,
    sleds: [{ id: 'a', owner: 0, x: 1 }, { id: 'b', owner: 1, x: 2 }],
    history: [{ round: 1, winner: 0 }, { round: 2, winner: null }],
  },
  seats: [{ name: '가', animal: 'rabbit', status: 'playing' }, { name: '나', animal: 'dog', status: 'away' }],
  stage: 'angle',
  extra: 'keep',
  lastThrow: {
    seq: 3, owner: 0, id: 'a', ms: 100,
    before: [{ id: 'b', owner: 1 }], after: [{ id: 'a', owner: 0 }, { id: 'b', owner: 1 }],
  },
})

describe('swapSeat', () => {
  it('0과 1을 바꾸고 null은 그대로', () => {
    expect(swapSeat(0)).toBe(1)
    expect(swapSeat(1)).toBe(0)
    expect(swapSeat(null)).toBeNull()
  })
})

describe('mySide', () => {
  it('mySeat 0이면 그대로', () => {
    const v = makeView()
    expect(mySide(v, 0)).toEqual(makeView())
  })
  it('mySeat 1이면 자리를 모두 맞바꾼다', () => {
    const r = mySide(makeView(), 1)
    expect(r.match.wins).toEqual([0, 1])
    expect(r.match.left).toEqual([3, 2])
    expect(r.match.first).toBe(1)
    expect(r.match.current).toBe(0)
    expect(r.match.winner).toBeNull()
    expect(r.match.sleds.map((s) => s.owner)).toEqual([1, 0])
    expect(r.match.history.map((h) => h.winner)).toEqual([1, null])
    expect(r.seats.map((s) => s.name)).toEqual(['나', '가'])
    expect(r.lastThrow.owner).toBe(1)
    expect(r.lastThrow.before[0].owner).toBe(0)
    expect(r.lastThrow.after.map((s) => s.owner)).toEqual([1, 0])
    expect(r.stage).toBe('angle')
    expect(r.extra).toBe('keep')
    expect(r.match.round).toBe(2)
  })
  it('승자가 있으면 바뀐다', () => {
    const v = makeView()
    v.match.winner = 0
    expect(mySide(v, 1).match.winner).toBe(1)
  })
  it('lastThrow가 null이어도 된다', () => {
    const v = makeView()
    v.lastThrow = null
    expect(mySide(v, 1).lastThrow).toBeNull()
  })
  it('원래 view를 바꾸지 않는다', () => {
    const v = makeView()
    mySide(v, 1)
    expect(v).toEqual(makeView())
  })
  it('두 번 하면 원래와 같다', () => {
    expect(mySide(mySide(makeView(), 1), 1)).toEqual(makeView())
  })
})
