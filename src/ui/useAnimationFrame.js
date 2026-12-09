// 매 프레임(1초에 약 60번) callback(지난 프레임부터 흐른 시간, 초)을 불러 주는 React 도우미
import { useEffect, useRef } from 'react'

// 한 프레임에 넘기는 시간의 최대값(초).
// 다른 앱에 갔다 오면 프레임 사이가 몇 초가 될 수 있는데, 그 시간을 한꺼번에 계산하면 썰매가 순간이동한다.
const MAX_FRAME = 0.1

export function useAnimationFrame(callback) {
  // 최신 callback을 기억해 둔다 (화면이 다시 그려져도 반복을 새로 시작하지 않게)
  const saved = useRef(callback)
  saved.current = callback

  useEffect(() => {
    let id
    let last = performance.now()
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, MAX_FRAME)
      last = now
      saved.current(dt, now)
      id = requestAnimationFrame(loop)
    }
    id = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(id)
  }, [])
}
