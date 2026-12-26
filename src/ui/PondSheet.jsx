// 게임 화면의 바탕: 연못 배경 그림 + 그 속 얼음 길 위의 얼음판 캔버스 + 아래 안내 띠
// 컴퓨터와 하기(GameScreen)와 온라인(OnlineGameScreen)이 함께 쓴다. 점수판·타이머 같은 것은 children으로 위에 얹는다.
import { useRef, useState, useLayoutEffect } from 'react'
import { pondLayout, waitingLayout } from './pond.js'
import { LANE } from './drawSheet.js'
import { SHEET, START, TARGET } from '../rules/sheet.js'

// overlay: 얼음판 자리(L)에 맞춰 얹을 것을 그리는 함수 (휴대폰의 라운드·남은 썰매 표시)
// hint: 글자면 아래쪽 안내 띠. { title, text, who } 모양이면 내가 조준할 차례라 얼음 길 가운데에 크게 보여 준다
//   (수정 요청 2026-12-21: "방향 조절 / 화살표를 보고 터치하세요!"처럼 가운데로)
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
  // 안내 띠: 폰은 얼음판 바로 아래. PC는 얼음 길이 화면 끝까지 닿아서, 화면 가운데(얼음 길 위) 조준 부채꼴 바로 위에
  // (사용자 피드백 2026-12-18: PC에서 오른쪽으로 빠져 있어 거슬림 → 가운데로)
  const fanTop = L && L.lane.top + (START.y - 56) * (L.lane.width / SHEET.width) // 조준 부채꼴 꼭대기 (반지름 56칸)
  // 양옆에서 기다리는 썰매와 그 위 이모지 말풍선(56 + 띄움)에도 겹치지 않게 더 위로. 낮은 화면은 과녁에 닿지 않게 썰매 바로 위까지만
  const wait = L && waitingLayout(L)
  const hintBottom = L && Math.min(fanTop - 12, wait.fullTop - (wait.small ? 6 : 73))
  const hintStyle = !L
    ? undefined
    : L.kind === 'mobile'
      ? { top: L.lane.top + L.lane.height + 8 * L.s, bottom: 'auto' }
      : { top: hintBottom, bottom: 'auto', transform: 'translateY(-100%)' }
  // 가운데 안내 자리: 과녁 아래 끝과 조준 부채꼴 꼭대기 사이 한가운데 (얼음판 칸 → 화면 픽셀)
  const guideTop = L && L.lane.top + ((TARGET.y + TARGET.rings[0] + START.y - 56) / 2) * (L.lane.width / SHEET.width)
  const big = hint && typeof hint === 'object'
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
      {hint && !big && <p className="hint" style={hintStyle}>{hint}</p>}
      {big && L && (
        <div className="aim-guide" role="status" style={{ left: L.lane.left + L.lane.width / 2, top: guideTop }}>
          {hint.who && <div className="aim-guide__who">{hint.who}</div>}
          <div className="aim-guide__title">{hint.title}</div>
          <div className="aim-guide__text">{hint.text}</div>
        </div>
      )}
    </div>
  )
}
