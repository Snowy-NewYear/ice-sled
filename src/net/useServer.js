// 서버와 주고받기 (React 훅)
// 서버에서 온 메시지를 화면이 쓰기 좋은 값들로 정리해 두고, 화면은 send()로 서버에 행동을 보낸다.
// 메시지 이름은 server/hub.js와 같다.
import { useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { SERVER_URL, myPlayerId } from './server.js'
import { getToken } from './auth.js'
import { isEmoji, EMOJI_SHOW_MS } from '../rules/emojis.js'

// 이 시간 안에 연결되지 않으면 "서버를 깨우는 중…"을 보여 준다 (무료 서버는 잠들어 있을 수 있다)
const WAKE_MS = 3000

export function useServer({ name, animal, wear }) {
  const [status, setStatus] = useState('connecting') // 'connecting' | 'waking' | 'online'
  const [place, setPlace] = useState(null) // 'entrance' | 'room' | 'game'
  const [room, setRoom] = useState(null)
  const [roomError, setRoomError] = useState(null)
  const [game, setGame] = useState(null)
  const [gameOver, setGameOver] = useState(null)
  const [emojis, setEmojis] = useState({}) // 지금 떠 있는 이모지 { 자리 번호: { emoji, key } }
  const socketRef = useRef(null)
  // 이 페이지에서 방금까지 게임을 하거나 방에서 친구를 기다리던 중인지
  // (다시 연결되면 서버에 resume: true로 알려서 하던 곳으로 돌아간다)
  const resumeRef = useRef(false)
  // 이름과 동물, 옷은 접속할 때 가장 최근 값을 꺼내 쓴다 (바뀌어도 다시 접속하지 않는다)
  const whoRef = useRef({ name, animal, wear })
  whoRef.current = { name, animal, wear }

  useEffect(() => {
    const socket = io(SERVER_URL)
    socketRef.current = socket
    const wake = setTimeout(() => setStatus((s) => (s === 'connecting' ? 'waking' : s)), WAKE_MS)

    // 이모지 말풍선: 자리마다 하나씩, 잠깐 떴다가 사라진다. 같은 사람이 또 보내면 새것으로 바뀌고 시간을 다시 센다
    const emojiTimers = {}
    let emojiKey = 0
    const clearEmojis = () => {
      Object.values(emojiTimers).forEach(clearTimeout)
      setEmojis({})
    }

    socket.on('connect', async () => {
      // 로그인했으면 로그인 표를 함께 보낸다 (서버가 확인하고 승패를 기록한다. 손님이면 null)
      const token = await getToken()
      if (!socket.connected) return // 표를 받는 사이 끊겼다 (다시 이어지면 또 인사한다)
      setStatus('online')
      const { name, animal, wear } = whoRef.current
      socket.emit('hello', { playerId: myPlayerId(), name, animal, wear, resume: resumeRef.current, token })
    })
    socket.on('disconnect', () => setStatus('connecting'))
    socket.on('where', ({ place }) => {
      setPlace(place)
      resumeRef.current = place === 'game' || place === 'room'
      setRoomError(null)
      if (place !== 'room') setRoom(null)
      if (place !== 'game') setGame(null)
      clearEmojis() // 지난 게임의 이모지가 남지 않게
      if (place === 'game') setGameOver(null)
    })
    socket.on('room', setRoom)
    socket.on('room:error', ({ error }) => setRoomError(error))
    socket.on('game', setGame)
    socket.on('emoji', ({ seat, emoji }) => {
      if (!isEmoji(emoji)) return
      clearTimeout(emojiTimers[seat])
      setEmojis((now) => ({ ...now, [seat]: { emoji, key: ++emojiKey } }))
      emojiTimers[seat] = setTimeout(() => setEmojis(({ [seat]: _, ...rest }) => rest), EMOJI_SHOW_MS)
    })
    socket.on('game:over', (result) => {
      resumeRef.current = false
      setGameOver(result)
    })

    return () => {
      clearTimeout(wake)
      clearEmojis()
      socket.disconnect()
    }
  }, [])

  // 서버에 행동을 보낸다
  const send = (event, data) => {
    // 방에 다시 들어가 볼 때는 이전 오류를 지운다 (서버의 새 대답을 기다리는 동안 옛 문구가 보이지 않게)
    if (event === 'room:join') setRoomError(null)
    socketRef.current?.emit(event, data)
  }

  return { status, place, room, roomError, game, gameOver, emojis, send }
}
