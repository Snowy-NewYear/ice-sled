// 2인 방과 방 코드
// 방장이 방을 만들면 4글자 코드가 생긴다. 친구가 그 코드로 들어오면 (두 번째 사람) 방에서 함께 기다리고,
// 방장이 [시작!]을 누르면(start) 게임이 시작된다 (사용자 요청 2026-12-18: 빈 썰매에 친구가 등장 → 시작! 버튼)
// 시작한 방은 게임이 끝나 end(code)를 부르기 전까지 남아 있어서, 세 번째 사람은 들어올 수 없다.

// 방 코드에 쓰는 글자 (헷갈리는 O, 0, I, 1은 뺐다)
export const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const CODE_LENGTH = 4

export function createRooms({ random = Math.random } = {}) {
  // code → { code, players: [{ playerId, name, animal }], started }  (players[0]이 방장)
  const rooms = new Map()

  // 아직 없는 새 코드를 만든다
  function newCode() {
    for (;;) {
      let code = ''
      for (let i = 0; i < CODE_LENGTH; i++) code += CODE_LETTERS[Math.floor(random() * CODE_LETTERS.length)]
      if (!rooms.has(code)) return code
    }
  }

  // 화면에서 온 코드는 글자일 때만 찾는다 (이상한 값이 와도 서버가 멈추지 않게)
  // 앞뒤 빈칸은 지우고 대문자로 바꿔서 찾는다
  const find = (code) => (typeof code === 'string' ? rooms.get(code.trim().toUpperCase()) : undefined)

  // 이 사람이 들어가 있는 "시작 전" 방의 코드 (시작한 방은 건너뛴다)
  function codeOf(playerId) {
    for (const room of rooms.values()) {
      if (!room.started && room.players.some((p) => p.playerId === playerId)) return room.code
    }
    return null
  }

  return {
    // 방을 만들고 코드를 돌려준다
    create(player) {
      const code = newCode()
      rooms.set(code, { code, players: [player], started: false })
      return code
    },

    // 코드로 들어간다. 두 번째 사람까지 들어갈 수 있다 (게임은 방장이 start를 불러야 시작)
    join(code, player) {
      const room = find(code)
      if (!room) return { ok: false, error: 'notFound' }
      if (room.started || room.players.length >= 2) return { ok: false, error: 'full' }
      room.players.push(player)
      return { ok: true, code: room.code, players: [...room.players] }
    },

    // 방장이 시작한다. 두 명이 모였을 때만 시작되고 { code, players }를 돌려준다. 아니면 null
    start(playerId) {
      const code = codeOf(playerId)
      const room = code && rooms.get(code)
      if (!room || room.players[0].playerId !== playerId || room.players.length < 2) return null
      room.started = true
      return { code, players: [...room.players] }
    },

    // 시작 전 방에서 나간다. 방장이 나가면 방이 없어지고, 친구가 나가면 방장 혼자 남는다
    // { code, closed(방이 없어졌는지), others(남아 있던 다른 사람 playerId들) }를 돌려준다. 방에 없으면 null
    leave(playerId) {
      const code = codeOf(playerId)
      if (!code) return null
      const room = rooms.get(code)
      const closed = room.players[0].playerId === playerId
      const others = room.players.filter((p) => p.playerId !== playerId).map((p) => p.playerId)
      if (closed) rooms.delete(code)
      else room.players = room.players.filter((p) => p.playerId !== playerId)
      return { code, closed, others }
    },

    // 시작 전 방의 사람들 (방장이 먼저). 방이 없으면 빈 목록
    playersOf(code) {
      const room = rooms.get(code)
      return room && !room.started ? [...room.players] : []
    },

    codeOf,

    // 게임이 끝나면 방을 지운다
    end(code) {
      rooms.delete(code)
    },
  }
}
