// 게임 화면의 바탕: 연못 배경 그림 + 그 속 얼음 길 위의 얼음판 캔버스 + 아래 안내 띠
// 컴퓨터와 하기(GameScreen)와 온라인(OnlineGameScreen)이 함께 쓴다. 점수판·타이머 같은 것은 children으로 위에 얹는다.
import { useRef, useState, useLayoutEffect } from 'react'
import { pondLayout } from './pond.js'
import { LANE } from './drawSheet.js'

export default function PondSheet({ canvasRef, hint, onPointerDown, children }) {
  const boxRef = useRef(null)
  const [box, setBox] = useState(null) // 화면 크기 (창 크기가 바뀌면 다시 잰다)
  useLayoutEffect(() => {
    const el = boxRef.current
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const L = box && pondLayout(box)
  // 안내 띠: 폰은 얼음판 바로 아래, PC는 얼음 길이 화면 끝까지 닿아서 길 오른쪽 아래 연못 위에
  const hintStyle = !L
    ? undefined
    : L.kind === 'mobile'
      ? { top: L.lane.top + L.lane.height + 8 * L.s, bottom: 'auto' }
      : { left: L.lane.left + L.lane.width + 40 * L.s, right: 'auto', margin: 0, bottom: 24 * L.s }
  return (
    <div
      ref={boxRef}
      className={`game ${L ? L.kind : ''}`}
      onPointerDown={onPointerDown}
      style={
        L
          ? {
              backgroundImage: `url(${L.bg.src})`,
              backgroundSize: `${L.bg.w * L.s}px ${L.bg.h * L.s}px`,
              backgroundPosition: `${L.ox}px ${L.oy}px`,
            }
          : undefined
      }
    >
      {L && (
        <canvas
          ref={canvasRef}
          className="sheet"
          width={LANE.width}
          height={LANE.height}
          data-ice-top={L.iceTop} // 얼음이 끝나는 줄(칸): drawSheet가 썰매를 여기서 사라지게 그린다
          style={{ left: L.lane.left, top: L.lane.top, width: L.lane.width, height: L.lane.height }}
        />
      )}
      {children}
      {hint && <p className="hint" style={hintStyle}>{hint}</p>}
    </div>
  )
}
