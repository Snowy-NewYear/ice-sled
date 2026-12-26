// 서버와 화면(소켓)을 잇는 곳
// 사람마다 "지금 어디에 있는지"(입구/방/게임)를 기억하고,
// 화면에서 온 메시지를 방(rooms.js), 썰매 한 판(game.js)에 전달한다.
import { createRooms } from './rooms.js'
import { createGame } from './game.js'
import { createNullStore } from './store.js'
import { matchResults } from './results.js'
import { ANIMALS, rivalAnimal } from '../src/net/character.js'
import { cleanWear } from '../src/rules/wear.js'
import { isEmoji, EMOJI_COOLDOWN_MS } from '../src/rules/emojis.js'

// 이름: 앞뒤 빈칸을 지우고 1~8글자면 그대로, 아니면 '친구'
function cleanName(name) {
  if (typeof name !== 'string') return '친구'
  const trimmed = name.trim()
  const length = [...trimmed].length // 글자 수 (이모지도 한 글자로 센다)
  return length >= 1 && length <= 8 ? trimmed : '친구'
}

// 동물: 마을의 동물 목록에 있으면 그대로, 아니면 토끼
const cleanAnimal = (animal) => (ANIMALS.includes(animal) ? animal : 'rabbit')

// timing: 게임 한 판의 시간 설정 (테스트에서 짧게 줄 때 쓴다. 없으면 game.js의 기본값)
//   roomGraceMs: 방장이 기다리다 끊겼을 때 방을 남겨 두는 시간 (기본 1분)
// store: 로그인 확인·승패 기록 저장소 (server/store.js. 없으면 로그인·기록이 꺼진 빈 저장소)
export function createHub(io, timing = {}, store = createNullStore()) {
  const { turnMs, botDelayMs, roundPauseMs, settlePadMs, emptyGraceMs, roomGraceMs = 60000 } = timing
  // 이모지를 다시 보낼 수 있을 때까지의 시간. 인터넷이 들쭉날쭉해도 화면에서 풀린 버튼이 막히지 않게 화면보다 조금 짧게
  const { emojiCooldownMs = EMOJI_COOLDOWN_MS - 200 } = timing
  // playerId → { playerId, name, animal, wear, socket, place, gameId, roomTimer, userId, emojiAt }
  //   place: 'entrance'(입구) | 'room'(방에서 기다리는 중: 방장이면 친구를, 친구면 시작을) | 'game'(게임 화면) | 'away'(게임 중 끊김)
  //   gameId: 나가지 않은 게임이 있으면 그 번호
  //   roomTimer: 방에서 기다리다 끊겼을 때, 1분 뒤 방을 없애는 예약 (없으면 null)
  //   userId: 로그인한 계정 id (손님은 null). 승패 기록에 쓴다
  //   wear: 마을에서 입은 옷 (rules/wear.js 모양의 글자, 없으면 빈 글자). 상대 화면이 옷을 입혀 그릴 때 쓴다
  //   emojiAt: 마지막으로 이모지를 보낸 때 (도배 막기)
  const people = new Map()
  // gameId → { game, players: [playerId], names: [이름], wears: [자리마다 입은 옷], code, userIds: [계정 id | null], bots: [컴퓨터 자리인지] }
  //   code: 방 코드 (컴퓨터와 하기는 null)
  const games = new Map()
  let nextGameId = 1
  const rooms = createRooms()

  // 이 자리들이 마을에서 입은 옷 (컴퓨터는 빈 글자)
  const wearsOf = (players) => players.map((p) => people.get(p.playerId)?.wear ?? '')

  // 이 사람이 있는 곳을 바꾸고 화면에 알린다
  function moveTo(person, place) {
    person.place = place
    person.socket?.emit('where', { place })
  }

  // 방을 없애는 예약을 취소한다 (방장이 돌아왔거나, 친구가 들어왔거나, 방을 나갔을 때)
  function cancelRoomTimer(person) {
    clearTimeout(person.roomTimer)
    person.roomTimer = null
  }

  // 방에 있는 사람들에게 방 모습을 보낸다: 코드, 들어온 사람들(방장이 먼저)의 이름·동물, 내 자리 번호
  // (화면은 두 번째 자리가 비어 있으면 빈 썰매를, 차 있으면 친구가 탄 썰매를 그린다)
  function sendRoom(code) {
    const players = rooms.playersOf(code)
    const seats = players.map((p) => ({ name: p.name, animal: p.animal }))
    const wears = wearsOf(players)
    players.forEach((p, mySeat) => {
      const person = people.get(p.playerId)
      if (person?.place === 'room') person.socket?.emit('room', { code, seats, wears, mySeat })
    })
  }

  // 시작 전 방에서 이 사람을 뺀다. 방장이 나가 방이 없어지면 남은 친구를 입구로 보내며 알려 주고,
  // 친구가 나가면 방장에게 빈 자리가 된 방 모습을 다시 보낸다
  function leaveRoom(person) {
    const result = rooms.leave(person.playerId)
    if (!result) return
    if (!result.closed) return sendRoom(result.code)
    for (const playerId of result.others) {
      const other = people.get(playerId)
      if (other?.place !== 'room') continue
      cancelRoomTimer(other)
      moveTo(other, 'entrance')
      other.socket?.emit('room:error', { error: 'closed' })
    }
  }

  // 게임 화면을 보는 사람들에게 각자의 자리 번호(mySeat)와 함께 게임 모습을 보낸다
  function sendGame(id) {
    const entry = games.get(id)
    if (!entry) return
    const view = entry.game.view()
    for (const playerId of entry.players) {
      const person = people.get(playerId)
      if (person?.gameId === id && person.place === 'game') {
        person.socket?.emit('game', { ...view, wears: entry.wears, mySeat: entry.game.seatOf(playerId) })
      }
    }
  }

  // 이모지를 그 게임을 보는 두 사람 모두에게(보낸 사람도) 보낸다. 게임 모습과 따로 보내서 썰매 움직임에 끼어들지 않는다
  function sendEmoji(person, emoji) {
    const entry = games.get(person.gameId)
    if (!entry || person.place !== 'game' || !isEmoji(emoji)) return
    const seat = entry.game.seatOf(person.playerId)
    const now = Date.now()
    if (seat < 0 || now - person.emojiAt < emojiCooldownMs) return
    person.emojiAt = now
    for (const playerId of entry.players) {
      const other = people.get(playerId)
      if (other?.gameId === person.gameId && other.place === 'game') other.socket?.emit('emoji', { seat, emoji })
    }
  }

  // 게임을 만든다. 친구와 하기: 방장이 [시작!]을 눌렀을 때 들어온 순서 [방장, 친구]로.
  // 컴퓨터와 하기: [나, 컴퓨터] (컴퓨터 자리는 bot: true)
  // (누가 먼저 던질지는 게임이 무작위로 정한다)
  function startGame(code, players) {
    const id = nextGameId++
    const entry = {
      game: null,
      players: players.filter((p) => !p.bot).map((p) => p.playerId), // 사람만 (컴퓨터는 소켓이 없다)
      names: players.map((p) => p.name),
      wears: wearsOf(players),
      code,
      // 시작할 때의 계정 id를 기억해 둔다 (끝났을 때 이 계정들에 승패를 적는다)
      userIds: players.map((p) => (p.bot ? null : people.get(p.playerId)?.userId ?? null)),
      bots: players.map((p) => Boolean(p.bot)),
    }
    games.set(id, entry)
    entry.game = createGame({
      players,
      turnMs,
      botDelayMs,
      roundPauseMs,
      settlePadMs,
      emptyGraceMs,
      onUpdate: () => sendGame(id),
      onEnd: ({ winner, history }) => endGame(id, winner, history),
    })
    const awayIds = [] // 방에서 기다리다 끊긴 채로 게임이 시작된 사람
    for (const playerId of entry.players) {
      const person = people.get(playerId)
      person.gameId = id
      cancelRoomTimer(person)
      if (person.socket) {
        moveTo(person, 'game')
      } else {
        person.place = 'away' // 돌아오면(resume) 게임으로 들어온다
        awayIds.push(playerId)
      }
    }
    entry.game.start() // 시작하면서 첫 게임 모습을 보낸다
    // 끊긴 사람의 자리는 "끊김"으로: 차례가 오면 컴퓨터가 대신 던진다
    for (const playerId of awayIds) entry.game.setConnected(playerId, false)
  }

  // 게임이 끝났다: 승패를 기록하고, 아직 그 게임에 있는 사람들에게 결과를 알리고 입구로 보낸다
  function endGame(id, winner, history) {
    const entry = games.get(id)
    if (!entry) return
    saveResults(id, entry, winner)
    for (const playerId of entry.players) {
      const person = people.get(playerId)
      if (person?.gameId !== id) continue // 이미 나간 사람
      person.gameId = null
      person.socket?.emit('game:over', { winner, history, names: entry.names })
      moveTo(person, 'entrance') // 끊긴 사람은 소켓이 없어 알림 없이 입구 상태만 된다
    }
    if (entry.code) rooms.end(entry.code) // 친구와 하기만 방이 있다
    games.delete(id)
  }

  // 로그인한 사람의 승패를 저장소에 적는다 (기다리지 않는다. 실패해도 게임은 그대로 끝난다)
  function saveResults(id, entry, winner) {
    const seats = entry.game.view().seats.map((s, i) => ({
      kind: entry.bots[i] ? 'bot' : 'human',
      status: s.status,
      userId: entry.userIds[i],
    }))
    const results = matchResults({ seats, winner })
    if (results.length === 0) return
    store
      .addResults(`pond-${Date.now()}-${id}`, results)
      .catch((error) => console.error('승패 기록 중 오류:', error))
  }

  // 방에 앉을 때 쓰는 정보
  const seatInfo = (person) => ({ playerId: person.playerId, name: person.name, animal: person.animal })

  // 아무 데도 들어가 있지 않은 사람인지 (방을 만들거나 들어갈 수 있는지)
  const isFree = (person) => person.place === 'entrance' && !person.gameId

  io.on('connection', (socket) => {
    let person = null // 이 소켓의 사람 (hello를 받은 뒤 정해진다)

    // 화면에서 온 메시지를 처리하다 오류가 나도 서버 전체가 멈추지 않게 감싼다
    const safe = (handler) => (data) => {
      try {
        handler(data)
      } catch (error) {
        console.error('메시지 처리 중 오류:', error)
      }
    }

    // 첫 인사: 나는 누구인지(playerId, 이름, 동물, 로그인 표 token), 하던 게임으로 돌아갈지(resume)
    // 로그인 표가 있으면 진짜인지 먼저 확인하고 나서 받아 준다 (그동안 온 다른 메시지는 무시된다.
    // 화면은 'where'를 받은 뒤에야 다른 메시지를 보내므로 괜찮다)
    let greeted = false // hello는 한 번만 받는다
    socket.on('hello', async (data) => {
      const { playerId, token } = data ?? {}
      if (greeted || typeof playerId !== 'string' || playerId.length === 0 || playerId.length > 100) return
      greeted = true
      let auth = null
      try {
        auth = await store.verifyToken(token)
      } catch (error) {
        console.error('로그인 확인 중 오류:', error)
      }
      if (!socket.connected) return // 확인하는 사이 연결이 끊겼다
      safe(greet)({ ...data, userId: auth?.userId ?? null })
    })

    // 확인이 끝난 첫 인사를 처리한다
    function greet({ playerId, name, animal, wear, resume, userId }) {
      person = people.get(playerId)
      if (person?.socket) {
        // 같은 사람이 새 창으로 접속: 이전 창은 끊되, "끊김"으로 치지 않는다
        const old = person.socket
        old.data.replaced = true
        old.disconnect(true)
      }
      if (!person) {
        person = { playerId, name: '친구', animal: 'rabbit', wear: '', socket: null, place: 'entrance', gameId: null, roomTimer: null, userId: null, emojiAt: 0 }
        people.set(playerId, person)
      }
      person.socket = socket
      person.name = cleanName(name)
      person.animal = cleanAnimal(animal)
      person.wear = cleanWear(wear)
      person.userId = userId

      // 나가지 않은 게임이 있으면: 방금까지 하던 중(resume: true)이면 이어서, 아니면 그 게임을 나간다
      const entry = games.get(person.gameId)
      if (entry && entry.game.seatOf(playerId) >= 0) {
        if (resume === true) {
          moveTo(person, 'game')
          entry.game.setConnected(playerId, true)
          sendGame(person.gameId)
        } else {
          person.gameId = null
          moveTo(person, 'entrance')
          entry.game.leave(playerId) // 그 자리는 끝까지 컴퓨터가 던진다
        }
        return
      }
      person.gameId = null
      // 방에서 친구를 기다리던 중이었다면:
      // 같은 페이지로 돌아왔으면(resume: true) 그 방을 다시 보여 주고,
      // 페이지를 새로 고쳤으면(resume: false) 방을 나간다 (게임과 같은 "새로 고침 = 돌아가지 않음" 규칙)
      const code = person.place === 'room' ? rooms.codeOf(playerId) : null
      cancelRoomTimer(person)
      if (code && resume === true) {
        moveTo(person, 'room')
        sendRoom(code)
      } else {
        if (code) leaveRoom(person)
        moveTo(person, 'entrance')
      }
    }

    // hello를 받은 뒤, 지금 이 사람의 창(소켓)에서 온 메시지만 처리한다
    const on = (event, handler) =>
      socket.on(event, safe((data) => person && person.socket === socket && handler(data ?? {})))

    // 방을 만든다: 4글자 코드를 받고 친구를 기다린다
    on('room:create', () => {
      if (!isFree(person)) return
      const code = rooms.create(seatInfo(person))
      moveTo(person, 'room')
      sendRoom(code)
    })

    // 코드로 방에 들어간다. 들어가지면 방장과 함께 방에서 기다린다 (방장 화면의 빈 썰매에 내가 나타난다)
    on('room:join', ({ code }) => {
      if (!isFree(person)) return
      const result = rooms.join(code, seatInfo(person))
      if (!result.ok) return socket.emit('room:error', { error: result.error })
      moveTo(person, 'room')
      sendRoom(result.code)
    })

    // 방장이 [시작!]을 눌렀다: 두 명이 모였으면 게임 시작
    on('room:start', () => {
      if (person.place !== 'room') return
      const result = rooms.start(person.playerId)
      if (result) startGame(result.code, result.players)
    })

    // 컴퓨터와 하기: 컴퓨터 자리와 바로 게임을 시작한다 (승패를 기록하려고 서버에서 한다)
    on('game:computer', () => {
      if (!isFree(person)) return
      startGame(null, [
        seatInfo(person),
        { playerId: `bot:${person.playerId}`, name: '컴퓨터', animal: rivalAnimal(person.animal), bot: true },
      ])
    })

    // 방에서 나간다 (방장이면 방이 없어지고, 친구면 방장 혼자 남는다)
    on('room:leave', () => {
      if (person.place !== 'room') return
      cancelRoomTimer(person)
      moveTo(person, 'entrance')
      leaveRoom(person)
    })

    // 각도 고정, 힘 고정 (차례인지, 값이 맞는지는 game.js가 살핀다)
    on('game:angle', ({ angle }) => {
      const entry = games.get(person.gameId)
      if (entry && person.place === 'game') entry.game.angle(person.playerId, angle)
    })
    on('game:power', ({ power }) => {
      const entry = games.get(person.gameId)
      if (entry && person.place === 'game') entry.game.power(person.playerId, power)
    })

    // 이모지 보내기 (내 차례가 아니어도 된다)
    on('game:emoji', ({ emoji }) => sendEmoji(person, emoji))

    // 게임에서 나간다: 입구로 가고, 그 게임 소식은 더 받지 않는다
    on('game:leave', () => {
      const entry = games.get(person.gameId)
      if (!entry) return
      person.gameId = null // 먼저 지운다 (나가면서 게임이 바로 끝나도 결과를 받지 않게)
      moveTo(person, 'entrance')
      entry.game.leave(person.playerId)
    })

    // 연결이 끊겼다: 방에서 기다리던 중이면 방을 1분 남겨 두고, 게임 중이었으면 "끊김"으로 알린다
    socket.on('disconnect', safe(() => {
      if (!person || socket.data.replaced || person.socket !== socket) return
      person.socket = null
      if (person.place === 'room') {
        // 코드를 보내려고 카톡 등에 다녀오는 중일 수 있다: 1분 동안은 방에 그대로 남겨 둔다
        const gone = person
        cancelRoomTimer(gone)
        gone.roomTimer = setTimeout(() => {
          gone.roomTimer = null
          // 1분 안에 돌아오지 않았고 게임도 시작되지 않았다: 방에서 뺀다 (방장이면 방이 없어진다)
          if (gone.place === 'room' && !gone.socket) {
            gone.place = 'entrance'
            leaveRoom(gone)
          }
        }, roomGraceMs)
        return // place는 'room' 그대로 (돌아오면 방을 다시 보여 준다)
      }
      const entry = games.get(person.gameId)
      if (entry) {
        person.place = 'away'
        entry.game.setConnected(person.playerId, false)
      } else {
        person.place = 'entrance'
      }
    }))
  })

  return {
    // 서버를 끌 때: 진행 중인 게임의 예약과 방을 없애는 예약을 모두 멈춘다
    close() {
      for (const entry of games.values()) entry.game.stop()
      games.clear()
      for (const person of people.values()) cancelRoomTimer(person) // 방을 없애는 예약도 멈춘다
    },
  }
}
