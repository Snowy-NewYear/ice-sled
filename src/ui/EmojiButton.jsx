// 이모지 버튼(오른쪽 아래)과 그 왼쪽에 한 줄로 펼쳐지는 고르는 창. 친구와 하는 온라인 게임에서만 쓴다
// 버튼을 누르면 창이 열리고, 다시 누르면 닫힌다. 이모지를 고르거나, 창 밖을 누르거나, Esc를 눌러도 닫힌다.
// - 버튼이나 창을 눌러도 얼음판 탭(방향·힘 정하기)으로 치지 않는다
// - 창 밖을 누른 것은 막지 않는다: 창이 열린 채 얼음판을 누르면 창이 닫히면서 방향·힘도 바로 정해진다
import { useEffect, useRef, useState } from 'react'
import { EMOJIS, EMOJI_COOLDOWN_MS } from '../rules/emojis.js'
import { playSfx } from './sound.js'

const srcOf = (id) => `emoji/${id}.png` // 페이지 주소 기준 (vite base './')

// 이모지 그림 한 개 (32×32 픽셀아트. 크기는 CSS가 정한다)
export function EmojiImage({ id }) {
  return <img className="emoji-img" src={srcOf(id)} alt="" draggable={false} />
}

// onSend(id): 고른 이모지를 서버에 보낸다
export default function EmojiButton({ onSend }) {
  const [open, setOpen] = useState(false)
  const [resting, setResting] = useState(false) // 방금 보내서 잠깐 쉬는 중
  const rootRef = useRef(null)
  const timerRef = useRef(null)

  // 그림을 미리 받아 둔다 (처음 창을 열거나 말풍선이 뜰 때 빈칸으로 깜빡이지 않게)
  useEffect(() => {
    for (const { id } of EMOJIS) new Image().src = srcOf(id)
    return () => clearTimeout(timerRef.current)
  }, [])

  useEffect(() => {
    if (!open) return
    const onDown = (e) => !rootRef.current?.contains(e.target) && setOpen(false)
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    // 설정 버튼처럼 누름을 밖으로 알리지 않는 곳을 눌러도 닫히게, 내려가는 길(capture)에서 듣는다
    document.addEventListener('pointerdown', onDown, true)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown, true)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const pick = (id) => {
    playSfx('tap')
    setOpen(false)
    setResting(true)
    timerRef.current = setTimeout(() => setResting(false), EMOJI_COOLDOWN_MS)
    onSend(id)
  }

  return (
    <div className="emoji-box" ref={rootRef} onPointerDown={(e) => e.stopPropagation()}>
      {open && <EmojiPicker onPick={pick} />}
      <button
        type="button"
        className="gear-btn emoji-btn"
        aria-label="이모지"
        title="이모지"
        aria-expanded={open}
        disabled={resting}
        onClick={() => {
          playSfx('tap')
          setOpen((o) => !o)
        }}
      >
        <EmojiImage id="party" />
      </button>
    </div>
  )
}

// 고르는 창: 여섯 개를 한 줄로 (세로로 세우면 휴대폰에서 상대의 남은 썰매를 가린다)
export function EmojiPicker({ onPick }) {
  return (
    <div className="emoji-picker">
      {EMOJIS.map(({ id, label }) => (
        <button key={id} type="button" aria-label={label} title={label} onClick={() => onPick(id)}>
          <EmojiImage id={id} />
        </button>
      ))}
    </div>
  )
}

// 말풍선: 그 사람의 남은 썰매 바로 위. left: 남은 썰매 칸의 가운데, bottom: 말풍선 꼬리 끝이 닿을 높이
export function EmojiBubble({ emoji, name, left, bottom }) {
  return (
    <div className="emoji-bubble" role="img" aria-label={`${name}: ${EMOJIS.find((e) => e.id === emoji)?.label}`} style={{ left, top: bottom }}>
      <EmojiImage id={emoji} />
    </div>
  )
}
