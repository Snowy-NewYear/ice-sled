// 서버와 화면 연결(hub.js) 검사: 진짜 서버를 빈 포트(0)에 띄우고, 진짜 소켓으로 두 사람이 접속해 본다.
import { test, expect, beforeEach, afterEach } from 'vitest'
import { io as connect } from 'socket.io-client'
import { createServer } from '../index.js'
import { createMemoryStore } from '../store.js'

// 짧은 시간 설정. 컴퓨터 대신 던지기(계산이 무겁다)는 테스트 중에 일어나지 않게 아주 길게 둔다
const FAST = { turnMs: 60000, botDelayMs: 60000, roundPauseMs: 20, settlePadMs: 10, emptyGraceMs: 60000, roomGraceMs: 500 }
let server
const sockets = []

beforeEach(async () => {
  server = await createServer({ port: 0, timing: FAST })
})
afterEach(async () => {
  sockets.splice(0).forEach((s) => s.disconnect())
  await server.close()
})

// 소켓을 열고 hello를 보낸다. 받은 메시지는 모두 기록해 두고 waitFor로 꺼내 본다.
function connectAs(playerId, { name = playerId, animal = 'rabbit', resume = false, token, wear } = {}) {
  const socket = connect(`http://localhost:${server.port}`, { forceNew: true, transports: ['websocket'] })
  socket.log = []
  socket.waiters = []
  socket.onAny((event, data) => {
    const entry = { event, data, used: false }
    socket.log.push(entry)
    for (const w of socket.waiters) {
      if (!entry.used && w.event === event && w.pred(data)) {
        entry.used = true
        socket.waiters = socket.waiters.filter((x) => x !== w)
        w.resolve(data)
      }
    }
  })
  socket.on('connect', () => socket.emit('hello', { playerId, name, animal, wear, resume, token }))
  sockets.push(socket)
  return socket
}

// 아직 꺼내지 않은 메시지 중 조건에 맞는 첫 메시지를 기다린다
function waitFor(socket, event, pred = () => true, ms = 3000) {
  const found = socket.log.find((e) => !e.used && e.event === event && pred(e.data))
  if (found) {
    found.used = true
    return Promise.resolve(found.data)
  }
  return new Promise((resolve, reject) => {
    const w = { event, pred, resolve }
    socket.waiters.push(w)
    setTimeout(() => reject(new Error(`${event} 메시지가 오지 않았습니다`)), ms)
  })
}
const place = (p) => (d) => d.place === p

// A가 방을 만들고, B가 코드(소문자로 바꿔서)로 들어와 방에서 만난 뒤, 방장 A가 [시작!]으로 게임을 시작한다
async function startGame({ tokens = [] } = {}) {
  const a = connectAs('a', { name: '하나', token: tokens[0] })
  await waitFor(a, 'where', place('entrance'))
  a.emit('room:create')
  await waitFor(a, 'where', place('room'))
  const { code } = await waitFor(a, 'room')
  const b = connectAs('b', { name: '두리', animal: 'fox', token: tokens[1] })
  await waitFor(b, 'where', place('entrance'))
  b.emit('room:join', { code: ` ${code.toLowerCase()} ` })
  await waitFor(b, 'where', place('room'))
  await waitFor(a, 'room', (r) => r.seats.length === 2)
  a.emit('room:start')
  await waitFor(a, 'where', place('game'))
  await waitFor(b, 'where', place('game'))
  const va = await waitFor(a, 'game')
  const vb = await waitFor(b, 'game')
  return { a, b, code, va, vb }
}

test('방 만들기 → 4글자 코드, 소문자 코드로 들어와 방장이 시작하면 둘 다 게임 시작 (자리 번호가 서로 다름)', async () => {
  const { code, va, vb } = await startGame()
  expect(code).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}$/)
  expect([va.mySeat, vb.mySeat].sort()).toEqual([0, 1])
  // 이름은 들어온 순서(방장, 친구), 모르는 동물 'fox'는 토끼로
  expect(va.seats.map((s) => s.name)).toEqual(['하나', '두리'])
  expect(va.seats.map((s) => s.animal)).toEqual(['rabbit', 'rabbit'])
  expect(va.stage).toBe('angle')
})

test('시작한 방에 세 번째 사람 → full, 없는 코드 → notFound', async () => {
  const { code } = await startGame()
  const c = connectAs('c')
  await waitFor(c, 'where', place('entrance'))
  c.emit('room:join', { code })
  expect(await waitFor(c, 'room:error')).toEqual({ error: 'full' })
  c.emit('room:join', { code: 'ZZZZ' === code ? 'YYYY' : 'ZZZZ' })
  expect(await waitFor(c, 'room:error')).toEqual({ error: 'notFound' })
})

test('이름은 앞뒤 빈칸을 지우고 1~8글자가 아니면 친구', async () => {
  const a = connectAs('a', { name: '  아주아주긴이름입니다  ' })
  await waitFor(a, 'where', place('entrance'))
  a.emit('room:create')
  const { code } = await waitFor(a, 'room')
  const b = connectAs('b', { name: '  두리  ', animal: 'tiger' })
  await waitFor(b, 'where', place('entrance'))
  b.emit('room:join', { code })
  await waitFor(a, 'room', (r) => r.seats.length === 2)
  a.emit('room:start')
  const v = await waitFor(b, 'game')
  expect(v.seats).toEqual([
    { name: '친구', animal: 'rabbit', status: 'playing' },
    { name: '두리', animal: 'tiger', status: 'playing' },
  ])
})

test('차례 사람이 각도·힘을 고정하면 둘 다 첫 번째 던지기(seq 1)를 받는다', async () => {
  const { a, b, va } = await startGame()
  const turn = va.match.current === va.mySeat ? a : b
  turn.emit('game:angle', { angle: 0 })
  await waitFor(turn, 'game', (v) => v.stage === 'power')
  turn.emit('game:power', { power: 0.3 })
  expect((await waitFor(a, 'game', (v) => v.lastThrow)).lastThrow.seq).toBe(1)
  expect((await waitFor(b, 'game', (v) => v.lastThrow)).lastThrow.seq).toBe(1)
})

test('게임 중 끊겼다가 resume: true로 다시 오면 게임으로, resume: false면 입구로 (그 자리는 나감)', async () => {
  const { a, b, va } = await startGame()
  const seatA = va.mySeat
  a.disconnect()
  await waitFor(b, 'game', (v) => v.seats[seatA].status === 'away')
  const a2 = connectAs('a', { resume: true })
  await waitFor(a2, 'where', place('game'))
  expect((await waitFor(a2, 'game')).mySeat).toBe(seatA)
  await waitFor(b, 'game', (v) => v.seats[seatA].status === 'playing')

  // 같은 playerId로 새 창: 이전 창(a2)은 끊기지만 "끊김"으로 치지 않고, resume: false라 게임을 나간다
  const a3 = connectAs('a', { resume: false })
  await waitFor(a3, 'where', place('entrance'))
  await waitFor(b, 'game', (v) => v.seats[seatA].status === 'left')
  // 바꿔치기는 끊김이 아니다: a3가 들어온 뒤 B가 'away'를 다시 받지 않는다
  expect(b.log.filter((e) => e.event === 'game' && e.data.seats[seatA].status === 'away' && !e.used)).toEqual([])
})

// 방을 만들고 방장(a)이 끊긴다. 서버가 끊김을 알아챌 때까지 잠깐 기다린다
async function hostLeavesRoom() {
  const a = connectAs('a', { name: '하나' })
  await waitFor(a, 'where', place('entrance'))
  a.emit('room:create')
  const { code } = await waitFor(a, 'room')
  a.disconnect()
  await new Promise((r) => setTimeout(r, 100))
  return code
}

test('방장이 방에서 끊겨도 1분(테스트는 짧게) 동안은 방이 남아 친구가 들어와 기다리고, 방장이 resume으로 돌아와 시작하면 게임', async () => {
  const code = await hostLeavesRoom()
  const b = connectAs('b', { name: '두리' })
  await waitFor(b, 'where', place('entrance'))
  b.emit('room:join', { code })
  await waitFor(b, 'where', place('room'))
  expect(await waitFor(b, 'room')).toEqual({ code, mySeat: 1, wears: ['', ''], seats: [{ name: '하나', animal: 'rabbit' }, { name: '두리', animal: 'rabbit' }] })
  // 방장이 같은 페이지로 돌아오면(resume: true) 친구가 들어와 있는 방으로
  const a2 = connectAs('a', { name: '하나', resume: true })
  await waitFor(a2, 'where', place('room'))
  expect((await waitFor(a2, 'room')).seats).toHaveLength(2)
  a2.emit('room:start')
  expect((await waitFor(a2, 'game')).mySeat).toBe(0)
  await waitFor(b, 'where', place('game'))
})

test('친구는 시작할 수 없고, 방장 혼자서도 시작할 수 없다', async () => {
  const a = connectAs('a', { name: '하나' })
  await waitFor(a, 'where', place('entrance'))
  a.emit('room:create')
  const { code } = await waitFor(a, 'room')
  a.emit('room:start') // 혼자: 아무 일도 없다
  const b = connectAs('b', { name: '두리' })
  await waitFor(b, 'where', place('entrance'))
  b.emit('room:join', { code })
  await waitFor(b, 'room')
  b.emit('room:start') // 친구: 아무 일도 없다
  await new Promise((r) => setTimeout(r, 150))
  expect(a.log.some((e) => e.event === 'game')).toBe(false)
  expect(b.log.some((e) => e.event === 'game')).toBe(false)
})

test('방에서 친구가 나가면 방장은 다시 혼자 (빈 자리), 방장이 나가면 친구는 입구로 + closed', async () => {
  const a = connectAs('a', { name: '하나' })
  await waitFor(a, 'where', place('entrance'))
  a.emit('room:create')
  const { code } = await waitFor(a, 'room')
  const b = connectAs('b', { name: '두리' })
  await waitFor(b, 'where', place('entrance'))
  b.emit('room:join', { code })
  await waitFor(a, 'room', (r) => r.seats.length === 2)
  b.emit('room:leave')
  await waitFor(b, 'where', place('entrance'))
  expect((await waitFor(a, 'room', (r) => r.seats.length === 1)).seats).toEqual([{ name: '하나', animal: 'rabbit' }])
  // 다시 들어왔다가, 이번엔 방장이 나간다
  b.emit('room:join', { code })
  await waitFor(a, 'room', (r) => r.seats.length === 2)
  a.emit('room:leave')
  await waitFor(b, 'where', place('entrance'))
  expect(await waitFor(b, 'room:error')).toEqual({ error: 'closed' })
})

test('방장이 방에서 끊겼다가 시간 안에 resume: true로 돌아오면 같은 코드의 기다리는 화면으로', async () => {
  const code = await hostLeavesRoom()
  const a2 = connectAs('a', { resume: true })
  await waitFor(a2, 'where', place('room'))
  expect(await waitFor(a2, 'room')).toEqual({ code, mySeat: 0, wears: [''], seats: [{ name: '하나', animal: 'rabbit' }] })
  // 남겨 둔 시간이 지나도 방은 그대로 (돌아왔으니 예약이 취소됐다)
  await new Promise((r) => setTimeout(r, FAST.roomGraceMs + 200))
  const b = connectAs('b')
  await waitFor(b, 'where', place('entrance'))
  b.emit('room:join', { code })
  await waitFor(a2, 'room', (r) => r.seats.length === 2)
  a2.emit('room:start')
  await waitFor(a2, 'where', place('game'))
  await waitFor(b, 'where', place('game'))
})

test('방장이 끊긴 채로 남겨 둔 시간이 지나면 방이 없어진다 (그 코드로 들어가면 notFound)', async () => {
  const code = await hostLeavesRoom()
  await new Promise((r) => setTimeout(r, FAST.roomGraceMs + 200))
  const b = connectAs('b')
  await waitFor(b, 'where', place('entrance'))
  b.emit('room:join', { code })
  expect(await waitFor(b, 'room:error')).toEqual({ error: 'notFound' })
})

test('방장이 페이지를 새로 고치면(resume: false) 방을 나가고 입구로 (그 코드로 들어가면 notFound)', async () => {
  const code = await hostLeavesRoom()
  const a2 = connectAs('a', { resume: false })
  await waitFor(a2, 'where', place('entrance'))
  const b = connectAs('b')
  await waitFor(b, 'where', place('entrance'))
  b.emit('room:join', { code })
  expect(await waitFor(b, 'room:error')).toEqual({ error: 'notFound' })
})

test('방에서 room:leave → 입구, 방이 없어진다', async () => {
  const a = connectAs('a')
  await waitFor(a, 'where', place('entrance'))
  a.emit('room:create')
  const { code } = await waitFor(a, 'room')
  a.emit('room:leave')
  await waitFor(a, 'where', place('entrance'))
  a.emit('room:join', { code })
  expect(await waitFor(a, 'room:error')).toEqual({ error: 'notFound' })
})

test('게임 중인 사람은 방을 만들 수 없다', async () => {
  const { a } = await startGame()
  const rooms = () => a.log.filter((e) => e.event === 'room').length
  const before = rooms()
  a.emit('room:create')
  await new Promise((r) => setTimeout(r, 200))
  expect(rooms()).toBe(before)
})

test('game:leave → 입구로, 그 게임 소식은 더 받지 않는다', async () => {
  const { a, b, va } = await startGame()
  a.emit('game:leave')
  await waitFor(a, 'where', place('entrance'))
  await waitFor(b, 'game', (v) => v.seats[va.mySeat].status === 'left')
  const count = a.log.filter((e) => e.event === 'game').length
  await new Promise((r) => setTimeout(r, 200))
  expect(a.log.filter((e) => e.event === 'game').length).toBe(count)
})

test('경기 끝 → 둘 다 game:over { winner, history, names } 후 입구로, 로그인한 두 사람의 승패가 기록된다', async () => {
  const store = await withStore()
  const { a, b } = await startGame({ tokens: ['tokA', 'tokB'] })
  // 자리 0은 라운드마다 첫 썰매만 과녁으로 세게, 나머지는 모두 힘 0 (빨리 끝나게)
  for (const s of [a, b]) {
    const play = (v) => {
      if (v.match.phase !== 'aim' || v.match.current !== v.mySeat) return
      if (v.stage === 'angle') s.emit('game:angle', { angle: 0 })
      if (v.stage === 'power') {
        const good = v.mySeat === 0 && v.match.left[0] === 3
        s.emit('game:power', { power: good ? 0.75 : 0 })
      }
    }
    s.on('game', play)
    // 이미 받아 둔 마지막 게임 모습으로 첫 차례를 시작한다
    play(s.log.filter((e) => e.event === 'game').at(-1).data)
  }
  const overA = await waitFor(a, 'game:over', () => true, 25000)
  const overB = await waitFor(b, 'game:over', () => true, 1000)
  expect(overA.winner).toBe(0)
  expect(overA.history).toEqual([{ round: 1, winner: 0 }, { round: 2, winner: 0 }])
  expect(overA.names).toEqual(['하나', '두리'])
  expect(overB).toEqual(overA)
  await waitFor(a, 'where', place('entrance'))
  await waitFor(b, 'where', place('entrance'))
  // 방장 a가 자리 0 → a 승, b 패
  expect(await resultsOf(store, 2)).toEqual([
    { userId: 'userA', won: true },
    { userId: 'userB', won: false },
  ])
}, 30000)

// ───────── 승패 기록 ─────────
// 기록 저장소(메모리)를 붙인 서버로 바꿔 띄운다. 'tokA', 'tokB'는 진짜 로그인 표로 친다
async function withStore() {
  await server.close()
  const store = createMemoryStore({ tokens: { tokA: 'userA', tokB: 'userB' } })
  server = await createServer({ port: 0, timing: FAST, store })
  return store
}
// 저장소에 기록이 n줄 쌓일 때까지 잠깐 기다린다
async function resultsOf(store, n) {
  for (let i = 0; i < 50 && store.results.length < n; i++) await new Promise((r) => setTimeout(r, 20))
  return store.results.map(({ userId, won }) => ({ userId, won }))
}

test('컴퓨터와 하기: game:computer → 바로 게임 (상대는 컴퓨터 자리, 내 동물과 다른 동물)', async () => {
  const a = connectAs('a', { name: '하나', animal: 'tiger' })
  await waitFor(a, 'where', place('entrance'))
  a.emit('game:computer')
  await waitFor(a, 'where', place('game'))
  const v = await waitFor(a, 'game')
  expect(v.mySeat).toBe(0)
  expect(v.seats).toEqual([
    { name: '하나', animal: 'tiger', status: 'playing' },
    { name: '컴퓨터', animal: 'pig', status: 'bot' },
  ])
})

test('로그인한 사람이 컴퓨터와 하다 나가면 패로 기록된다 (match_id는 pond-로 시작)', async () => {
  const store = await withStore()
  const a = connectAs('a', { token: 'tokA' })
  await waitFor(a, 'where', place('entrance'))
  a.emit('game:computer')
  await waitFor(a, 'game')
  a.emit('game:leave')
  await waitFor(a, 'where', place('entrance'))
  expect(await resultsOf(store, 1)).toEqual([{ userId: 'userA', won: false }])
  expect(store.results[0].matchId).toMatch(/^pond-/)
})

test('가짜 로그인 표·손님은 기록하지 않는다', async () => {
  const store = await withStore()
  const a = connectAs('a', { token: 'fake' })
  await waitFor(a, 'where', place('entrance'))
  a.emit('game:computer')
  await waitFor(a, 'game')
  a.emit('game:leave')
  await waitFor(a, 'where', place('entrance'))
  await new Promise((r) => setTimeout(r, 100))
  expect(store.results).toEqual([])
})

test('친구와 하기: 둘 다 나가기로 나가면 둘 다 패로 기록', async () => {
  const store = await withStore()
  const a = connectAs('a', { name: '하나', token: 'tokA' })
  await waitFor(a, 'where', place('entrance'))
  a.emit('room:create')
  const { code } = await waitFor(a, 'room')
  const b = connectAs('b', { name: '두리', token: 'tokB' })
  await waitFor(b, 'where', place('entrance'))
  b.emit('room:join', { code })
  await waitFor(a, 'room', (r) => r.seats.length === 2)
  a.emit('room:start')
  const vb = await waitFor(b, 'game')
  // 둘 다 나간 판 → 이긴 사람 없음 → 나간 사람은 모두 패
  a.emit('game:leave')
  await waitFor(b, 'game', (v) => v.seats[1 - vb.mySeat].status === 'left')
  b.emit('game:leave')
  const rows = await resultsOf(store, 2)
  expect(rows).toEqual(
    expect.arrayContaining([
      { userId: 'userA', won: false },
      { userId: 'userB', won: false },
    ]),
  )
  expect(rows).toHaveLength(2)
})

// ---------- 이모지 ----------
const emojisOf = (socket) => socket.log.filter((e) => e.event === 'emoji').map((e) => e.data.emoji)

test('이모지: 보낸 사람과 상대 모두에게 보낸 사람의 자리 번호와 함께 간다', async () => {
  const { a, b, vb } = await startGame()
  b.emit('game:emoji', { emoji: 'heart' })
  expect(await waitFor(a, 'emoji')).toEqual({ seat: vb.mySeat, emoji: 'heart' })
  expect(await waitFor(b, 'emoji')).toEqual({ seat: vb.mySeat, emoji: 'heart' })
})

test('이모지: 목록에 없는 것과 연달아 보낸 것은 전하지 않는다. 상대는 기다리지 않는다', async () => {
  const { a, b } = await startGame()
  a.emit('game:emoji', { emoji: 'poop' })
  a.emit('game:emoji')
  a.emit('game:emoji', { emoji: 'party' })
  a.emit('game:emoji', { emoji: 'angry' }) // 너무 빨리 또 보냄
  await waitFor(b, 'emoji')
  b.emit('game:emoji', { emoji: 'please' })
  await waitFor(a, 'emoji', (e) => e.emoji === 'please')
  await waitFor(b, 'emoji', (e) => e.emoji === 'please')
  expect(emojisOf(b)).toEqual(['party', 'please'])
})

test('이모지: 쉬는 시간이 지나면 다시 보낼 수 있다', async () => {
  await server.close()
  server = await createServer({ port: 0, timing: { ...FAST, emojiCooldownMs: 100 } })
  const { a, b } = await startGame()
  a.emit('game:emoji', { emoji: 'party' })
  await waitFor(b, 'emoji')
  await new Promise((r) => setTimeout(r, 150))
  a.emit('game:emoji', { emoji: 'angry' })
  expect((await waitFor(b, 'emoji')).emoji).toBe('angry')
})

test('이모지: 게임을 나간 사람은 보내지도 받지도 않는다', async () => {
  const { a, b } = await startGame()
  b.emit('game:leave')
  await waitFor(b, 'where', place('entrance'))
  b.emit('game:emoji', { emoji: 'angry' })
  a.emit('game:emoji', { emoji: 'heart' })
  await new Promise((r) => setTimeout(r, 100))
  expect(emojisOf(b)).toEqual([])
  expect(emojisOf(a)).not.toContain('angry')
})

// ---------- 마을에서 입은 옷 ----------
test('옷: 방과 게임에서 자리마다 입은 옷을 둘 다에게 알려 준다, 이상한 옷 정보는 버린다', async () => {
  const a = connectAs('a', { wear: '{"top":"top_musa","head":"head_gat"}' })
  await waitFor(a, 'where', place('entrance'))
  const b = connectAs('b', { wear: { head: 'head_gat' } }) // 글자가 아닌 옷 정보
  await waitFor(b, 'where', place('entrance'))
  a.emit('room:create')
  const { code } = await waitFor(a, 'room')
  b.emit('room:join', { code })
  const wears = ['{"head":"head_gat","top":"top_musa"}', '']
  expect((await waitFor(b, 'room')).wears).toEqual(wears)
  await waitFor(a, 'room', (r) => r.seats.length === 2)
  a.emit('room:start')
  for (const socket of [a, b]) expect((await waitFor(socket, 'game')).wears).toEqual(wears)
})

test('옷: 컴퓨터와 하기에서 컴퓨터는 빈 글자', async () => {
  const a = connectAs('a', { wear: '{"head":"head_gat"}' })
  await waitFor(a, 'where', place('entrance'))
  a.emit('game:computer')
  expect((await waitFor(a, 'game')).wears).toEqual(['{"head":"head_gat"}', ''])
})
