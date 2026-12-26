// 친구와 하기 (온라인 1대1): 서버에 접속해서 지금 있는 곳에 맞는 화면을 보여 준다
//   서버 연결 중 → 친구와 하기 화면(방 만들기 / 코드로 들어가기) → 방(방 코드, 친구가 오면 방장이 시작!) → 게임 → 결과
// 로그인한 사람의 컴퓨터와 하기(computer)도 이 화면을 쓴다: 승패를 기록하려고 서버에서 컴퓨터와 한다
//   서버 연결 중 → (바로) 게임 → 결과 (다시 하기 / 처음으로)
// 이 화면이 사라지면(시작 화면으로 돌아가면) 서버 연결도 끊긴다.
import { useEffect, useRef, useState } from 'react'
import { useServer } from '../net/useServer.js'
import { mySide, swapSeat } from '../net/perspective.js'
import { villageName, myName } from '../net/nickname.js'
import { myAnimal } from '../net/character.js'
import { ME, dressed, myWear } from '../net/look.js'
import OnlineGameScreen from './OnlineGameScreen.jsx'
import ResultScreen from './ResultScreen.jsx'
import { BG_STYLE, SledPicture, TargetPicture } from './StartScreen.jsx'
import { playSfx } from './sound.js'
import SledParade from './SledParade.jsx'

// 방 들어가기 오류 문구
const ROOM_ERRORS = {
  notFound: '없는 방 코드예요',
  full: '이미 두 명이 들어간 방이에요',
  closed: '방장이 방을 나갔어요',
}

// onHome: 시작 화면으로 돌아가기, computer: 컴퓨터와 하기인지
export default function OnlineScreen({ onHome, computer = false }) {
  // 서버에는 마을 닉네임만 보낸다. 없으면 빈 이름('')을 보내고, 서버가 '친구'로 바꾼다
  // (둘 다 닉네임이 없을 때 서로 '나'로 보이지 않게)
  const { status, place, room, roomError, game, gameOver, emojis, send } = useServer({ name: villageName() ?? '', animal: myAnimal(), wear: myWear() })
  // 마지막으로 받은 내 자리 번호 (경기 결과를 내 쪽에서 보이게 바꿀 때 쓴다)
  const mySeatRef = useRef(0)
  // 마지막 게임의 동물 [나, 상대] (결과 화면에 얼굴로 보여 준다)
  const animalsRef = useRef(null)
  useEffect(() => {
    if (!game) return
    mySeatRef.current = game.mySeat
    const { seats, wears } = mySide(game, game.mySeat)
    if (seats) animalsRef.current = [ME, dressed(seats[1].animal, wears?.[1])]
  }, [game])

  // 컴퓨터와 하기: 서버 입구에 들어오면 바로 컴퓨터와 게임을 시작해 달라고 한다 (한 번만)
  // 경기가 끝나 입구로 돌아왔을 때(결과 화면)는 [다시 하기]를 눌러야 새 게임
  const askedRef = useRef(false)
  useEffect(() => {
    if (place === 'game') askedRef.current = false
    if (computer && status === 'online' && place === 'entrance' && !gameOver && !askedRef.current) {
      askedRef.current = true
      send('game:computer')
    }
  })

  // 경기 결과 ([처음으로]만)
  if (gameOver) {
    const result = toMySide(gameOver, mySeatRef.current)
    result.names = [myName(), result.names[1]] // 내 이름은 늘 이 폰의 이름으로
    // 컴퓨터와 하기는 [다시 하기]로 바로 새 게임
    const again = computer ? () => send('game:computer') : undefined
    return <ResultScreen match={result} names={result.names} animal={ME} animals={animalsRef.current ?? undefined} onAgain={again} onHome={onHome} />
  }

  // 서버에 아직 연결되지 않았다
  if (status !== 'online' || place === null) {
    return (
      // 시작 화면과 같은 연못 위로 동물들이 썰매를 타고 슝슝 지나간다 (첫 썰매에는 내 동물)
      <div className="menu start waiting" style={BG_STYLE}>
        <SledParade first={ME} />
        <p className="start-text waiting-text" role="status">
          {status === 'waking' ? '서버를 깨우는 중… (30초쯤 걸릴 수 있어요)' : '서버에 연결하는 중…'}
        </p>
        <button className="btn btn-sub" onClick={onHome}>뒤로</button>
      </div>
    )
  }

  if (place === 'game' && game) return <OnlineGameScreen game={game} send={send} onLeave={onHome} emojis={emojis} />

  // 방에서 기다리는 중 (방장: 친구를 기다렸다가 [시작!], 친구: 방장이 시작하기를 기다림)
  if (place === 'room' && room) return <RoomWaiting room={room} send={send} />

  // 컴퓨터와 하기: 게임이 시작되기를 기다린다
  if (computer) {
    return (
      <div className="menu start waiting" style={BG_STYLE}>
        <p className="start-text waiting-text" role="status">컴퓨터와 하기 준비 중…</p>
        <button className="btn btn-sub" onClick={onHome}>뒤로</button>
      </div>
    )
  }

  // 입구: 방 만들기 / 친구 방에 들어가기
  return <Entrance roomError={roomError} send={send} onBack={onHome} />
}

// 방에서 기다리는 화면 (사용자 요청 2026-12-18: 연못 위 방 코드 카드 + 과녁 + 빈 썰매.
// 친구가 들어오면 빈 썰매에 친구가 타서 나타나고, 방장의 [취소]가 [시작!]으로 바뀐다)
// 썰매에는 늘 "상대"가 탄다: 방장 화면에는 들어온 친구가, 친구 화면에는 방장이 보인다
function RoomWaiting({ room, send }) {
  const host = room.mySeat !== 1 // 내가 방장인지
  const seats = room.seats ?? []
  const other = seats[host ? 1 : 0] // 상대 (방장 화면에서 친구가 아직 없으면 undefined)
  const otherWear = room.wears?.[host ? 1 : 0] // 상대가 마을에서 입은 옷
  // 이름이 없으면 서버가 '친구'로 보낸다: "친구 님"이 되지 않게
  const who = (name) => (name === '친구' ? '친구가' : `${name} 님이`)

  let text = '친구를 기다리는 중…'
  if (!host) text = '방장이 시작하기를 기다리는 중…'
  else if (other) text = `${who(other.name)} 들어왔어요!`

  return (
    // 로비와 같은 틀: 위쪽 보라색 막대에 제목, 아래에 카드·과녁·썰매·버튼 (수정 요청 2026-12-21)
    <div className="menu start lobby room" style={BG_STYLE}>
      <header className="start-bar">
        <h1 className="start-bar__title">방 코드</h1>
      </header>
      <div className="lobby-gap" />
      <div className="card room-card">
        <div className="room-code-row">
          <div className="room-code">{room.code}</div>
          {host && <CopyButton code={room.code} />}
        </div>
        <div className="room-tip">{host ? '친구에게 이 코드를 알려 주세요' : '친구 방에 들어왔어요'}</div>
      </div>
      <TargetPicture />
      {/* 상대가 바뀌면(들어오면) 썰매를 새로 그리며 통 튀어나오게 한다 */}
      <div key={other ? `${other.name}-${other.animal}` : 'empty'} className={other ? 'room-sled arrive' : 'room-sled'}>
        <SledPicture animal={other ? dressed(other.animal, otherWear) : null} owner={1} />
      </div>
      <p className="start-text room-text" role="status">{text}</p>
      {host && other ? (
        <>
          <button className="btn btn-start" onClick={() => { playSfx('tap'); send('room:start') }}>시작!</button>
          <button className="room-leave" onClick={() => send('room:leave')}>나가기</button>
        </>
      ) : (
        <button className="btn btn-start" onClick={() => send('room:leave')}>{host ? '취소' : '나가기'}</button>
      )}
    </div>
  )
}

// 방 코드 복사 버튼: 누르면 코드를 복사하고 잠깐 체크 표시(✓)로 바뀐다 (윷놀이 초대코드 복사와 같은 방식)
// (사용자 피드백 2026-12-18: "친구코드 복사 가능하게 버튼 만들기 (LIKE 윷놀이)")
function CopyButton({ code }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(timer)
  }, [copied])
  const copy = () => {
    navigator.clipboard
      ?.writeText(code)
      .then(() => setCopied(true))
      .catch(() => {}) // 복사를 막아 둔 브라우저면 아무 일도 없다 (코드는 화면에 보인다)
  }
  return (
    <button type="button" className={`copy-btn${copied ? ' is-done' : ''}`} aria-label={copied ? '복사했어요' : '방 코드 복사'} onClick={copy}>
      {copied ? (
        // 체크 표시 (도트)
        <svg viewBox="0 0 11 11" width="22" height="22" shapeRendering="crispEdges" aria-hidden="true">
          <path d="M9 2h2v2h-1v1h-1v1h-1v1h-1v1h-1v1h-2v-1h-1v-1h-1v-1h-1v-2h2v1h1v1h1v-1h1v-1h1v-1h1z" />
        </svg>
      ) : (
        // 겹친 네모 두 개 (도트)
        <svg viewBox="0 0 11 11" width="22" height="22" shapeRendering="crispEdges" aria-hidden="true">
          <path d="M3 0h8v8h-2v-1h1v-6h-6v1h-1z M0 3h8v8h-8z M1 4v6h6v-6z" fillRule="evenodd" />
        </svg>
      )}
    </button>
  )
}

// 친구와 하기 화면 (입구)
function Entrance({ roomError, send, onBack }) {
  const [code, setCode] = useState('') // 입력한 방 코드 (대문자로 바꿔서 보여 준다)
  // 오류 문구를 보여 줄지: 코드를 고치기 시작하면 숨기고, [들어가기]를 다시 누르면 보여 준다
  const [showError, setShowError] = useState(true)

  // [들어가기] (입력 칸에서 엔터를 눌러도 같다)
  function join(e) {
    e.preventDefault() // 페이지가 새로 고쳐지지 않게
    setShowError(true)
    send('room:join', { code })
  }

  return (
    // 로비와 같은 틀: 위쪽 보라색 막대 + 로고·과녁·썰매 + 아래 크림색 버튼들 (수정 요청 2026-12-21)
    <div className="menu start lobby" style={BG_STYLE}>
      <header className="start-bar">
        <h1 className="start-bar__title">친구와 하기</h1>
      </header>
      <img className="start-logo" src="art/logo.webp" alt="" />
      <TargetPicture />
      <SledPicture animal={ME} />
      <div className="start-menu">
      <button className="btn btn-start" onClick={() => send('room:create')}>방 만들기</button>
      <form className="card join-card" onSubmit={join}>
        <div className="join-label">친구 방에 들어가기</div>
        <input
          className="code-input"
          value={code}
          maxLength={4}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder="코드 입력"
          onChange={(e) => {
            setCode(e.target.value.toUpperCase())
            setShowError(false) // 코드를 고치면 이전 오류 문구는 지운다
          }}
        />
        {showError && roomError && <div className="code-error">{ROOM_ERRORS[roomError]}</div>}
        <button className="btn btn-start btn-small" type="submit">들어가기</button>
      </form>
      <button className="btn btn-start" onClick={onBack}>← 뒤로</button>
      </div>
    </div>
  )
}

// 서버의 경기 결과(자리 0·1 기준)를 "나 = 0"으로 바꾼다 (게임 화면의 mySide와 같은 방법)
// 이름도 [내 이름, 상대 이름] 순서가 된다
function toMySide({ winner, history, names }, mySeat) {
  if (mySeat !== 1) return { winner, history, names }
  return {
    winner: swapSeat(winner),
    history: history.map((h) => ({ ...h, winner: swapSeat(h.winner) })),
    names: [names[1], names[0]],
  }
}
