// 게임 화면의 바탕: 연못 배경 그림 + 그 속 얼음 길 위의 얼음판 캔버스 + 아래 안내 띠
// 컴퓨터와 하기(GameScreen)와 온라인(OnlineGameScreen)이 함께 쓴다. 점수판·타이머 같은 것은 children으로 위에 얹는다.
import { useRef, useState, useLayoutEffect } from 'react'
import { pondLayout } from './pond.js'
import { LANE } from './drawSheet.js'

// overlay: 얼음판 자리(L)에 맞춰 얹을 것을 그리는 함수 (휴대폰의 라운드·남은 썰매 표시)
export default function PondSheet({ canvasRef, hint, onPointerDown, overlay, children }) {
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
  // 안내 띠: 폰은 얼음판 바로 아래, PC는 얼음 길이 화면 끝까지 닿아서 길 오른쪽 연못 위, 출발 썰매 높이에
  const hintStyle = !L
    ? undefined
    : L.kind === 'mobile'
      ? { top: L.lane.top + L.lane.height + 8 * L.s, bottom: 'auto' }
      : { left: L.lane.left + L.lane.width + 28 * L.s, right: 'auto', margin: 0, bottom: 110 * L.s }
  return (
    <div
      ref={boxRef}
      className={`game ${L ? L.kind : ''}`}
      onPointerDown={onPointerDown}
    >
      {L && (
        <>
          {/* 뒤: 같은 그림을 화면에 꽉 차게 키워 흐리게. 화면이 그림보다 넓을 때 양옆 빈 곳을 채운다 */}
          <div className="pond-back" style={{ backgroundImage: `url(${L.bg.src})` }} />
          {/* 앞: 얼음판 위치에 꼭 맞춘 그림 */}
          <div
            className="pond-front"
            style={{
              backgroundImage: `url(${L.bg.src})`,
              left: L.ox,
              top: L.oy,
              width: L.bg.w * L.s,
              height: L.bg.h * L.s,
            }}
          />
        </>
      )}
      {L && (
        <canvas
          ref={canvasRef}
          className="sheet"
          width={LANE.width}
          height={LANE.height}
          style={{ left: L.lane.left, top: L.lane.top, width: L.lane.width, height: L.lane.height }}
        />
      )}
      {L && overlay?.(L)}
      {children}
      {hint && <p className="hint" style={hintStyle}>{hint}</p>}
    </div>
  )
}
