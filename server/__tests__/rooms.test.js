// 2인 방 테스트
import { describe, it, expect } from 'vitest'
import { createRooms, CODE_LETTERS } from '../rooms.js'

const host = { playerId: 'p1', name: '하나', animal: 'rabbit' }
const guest = { playerId: 'p2', name: '두리', animal: 'fox' }
const third = { playerId: 'p3', name: '세나', animal: 'bear' }

describe('2인 방', () => {
  it('방 코드는 4글자이고 모두 CODE_LETTERS 안에 있다', () => {
    const code = createRooms({}).create(host)
    expect(code).toHaveLength(4)
    for (const ch of code) expect(CODE_LETTERS).toContain(ch)
  })

  it('소문자·앞뒤 빈칸이 섞여도 들어간다', () => {
    const rooms = createRooms({})
    const code = rooms.create(host)
    const r = rooms.join(` ${code.toLowerCase()} `, guest)
    expect(r.ok).toBe(true)
    expect(r.code).toBe(code)
  })

  it('두 번째가 들어오면 두 명이 함께 기다리고, 방장이 start해야 시작된 방이 된다', () => {
    const rooms = createRooms({})
    const code = rooms.create(host)
    expect(rooms.codeOf('p1')).toBe(code)
    const r = rooms.join(code, guest)
    expect(r.players).toEqual([host, guest])
    expect(rooms.codeOf('p2')).toBe(code) // 친구도 아직 시작 전 방에 있다
    expect(rooms.playersOf(code)).toEqual([host, guest])
    expect(rooms.start('p2')).toBeNull() // 친구는 시작할 수 없다
    expect(rooms.start('p1')).toEqual({ code, players: [host, guest] })
    expect(rooms.codeOf('p1')).toBeNull() // 시작한 방은 codeOf에 안 나온다
    expect(rooms.playersOf(code)).toEqual([])
  })

  it('방장 혼자서는 시작할 수 없다', () => {
    const rooms = createRooms({})
    rooms.create(host)
    expect(rooms.start('p1')).toBeNull()
  })

  it('두 명이 있는 방에 세 번째는 full (시작 전에도)', () => {
    const rooms = createRooms({})
    const code = rooms.create(host)
    rooms.join(code, guest)
    expect(rooms.join(code, third)).toEqual({ ok: false, error: 'full' })
  })

  it('친구가 나가면 방장 혼자 남고, 다른 사람이 다시 들어올 수 있다', () => {
    const rooms = createRooms({})
    const code = rooms.create(host)
    rooms.join(code, guest)
    expect(rooms.leave('p2')).toEqual({ code, closed: false, others: ['p1'] })
    expect(rooms.playersOf(code)).toEqual([host])
    expect(rooms.join(code, third).ok).toBe(true)
  })

  it('없는 코드·이상한 값은 notFound', () => {
    const rooms = createRooms({})
    for (const c of ['ZZZZ', 1234, undefined, null]) {
      expect(rooms.join(c, guest)).toEqual({ ok: false, error: 'notFound' })
    }
  })

  it('방장이 나가면 방이 없어진다', () => {
    const rooms = createRooms({})
    const code = rooms.create(host)
    rooms.join(code, guest)
    expect(rooms.leave('p1')).toEqual({ code, closed: true, others: ['p2'] })
    expect(rooms.join(code, guest)).toEqual({ ok: false, error: 'notFound' })
    expect(rooms.leave('p1')).toBeNull()
  })

  it('시작한 방에서는 leave가 null이고, end 뒤에는 notFound', () => {
    const rooms = createRooms({})
    const code = rooms.create(host)
    rooms.join(code, guest)
    rooms.start('p1')
    expect(rooms.leave('p1')).toBeNull()
    rooms.end(code)
    expect(rooms.join(code, third)).toEqual({ ok: false, error: 'notFound' })
  })

  it('이미 있는 코드는 다시 만들지 않는다', () => {
    let calls = 0
    // 처음 4번은 같은 값(AAAA), 이후엔 다른 값
    const random = () => (calls++ < 8 ? 0 : 0.5)
    const rooms = createRooms({ random })
    const a = rooms.create(host)
    const b = rooms.create(guest)
    expect(a).toBe('AAAA')
    expect(b).not.toBe(a)
  })
})
