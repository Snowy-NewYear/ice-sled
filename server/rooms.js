// 2인 방과 방 코드
// 방장이 방을 만들면 4글자 코드가 생긴다. 친구가 그 코드로 들어오면 (두 번째 사람) 바로 게임이 시작된다.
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

    // 코드로 들어간다. 두 번째 사람이 들어오면 방이 시작된다
    join(code, player) {
      const room = find(code)
      if (!room) return { ok: false, error: 'notFound' }
      if (room.started || room.players.length >= 2) return { ok: false, error: 'full' }
      room.players.push(player)
      room.started = true
      return { ok: true, code: room.code, players: [...room.players] }
    },

    // 시작 전 방에서 나간다. 시작 전 방에는 방장뿐이라 방을 없애고 그 코드를 돌려준다. 아니면 null
    leave(playerId) {
      const code = codeOf(playerId)
      if (!code) return null
      rooms.delete(code)
      return code
    },

    codeOf,

    // 게임이 끝나면 방을 지운다
    end(code) {
      rooms.delete(code)
    },
  }
}
