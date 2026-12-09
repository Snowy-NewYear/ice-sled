// 시작 화면: 제목, 내 동물이 탄 썰매, "친구와 하기" / "컴퓨터와 하기", (마을 안이면) "마을로 돌아가기"
import { useEffect, useRef } from 'react'
import { isInVillage, exitToVillage } from '../net/village.js'
import { drawSled } from './drawSheet.js'

export default function StartScreen({ animal, onStart }) {
  return (
    <div className="menu">
      <h1 className="title">얼음 썰매</h1>
      <SledPicture animal={animal} />
      <p className="menu-text">썰매를 박차서<br />과녁 한가운데에 세워라!</p>
      <button className="btn" onClick={() => onStart('friend')}>친구와 하기</button>
      <button className="btn" onClick={() => onStart('computer')}>컴퓨터와 하기</button>
      {isInVillage() && (
        <button className="btn btn-sub" onClick={() => exitToVillage()}>마을로 돌아가기</button>
      )}
    </div>
  )
}

// 내 동물이 썰매에 탄 그림 (동물 그림을 다 불러올 때까지 잠깐 다시 그린다)
function SledPicture({ animal }) {
  const ref = useRef(null)
  useEffect(() => {
    let tries = 0
    const draw = () => {
      const ctx = ref.current?.getContext('2d')
      if (!ctx) return
      ctx.imageSmoothingEnabled = false
      ctx.clearRect(0, 0, 56, 64)
      drawSled(ctx, { owner: 0, x: 14, y: 20 }, animal, 2)
      if (++tries < 20) timer = setTimeout(draw, 100)
    }
    let timer = setTimeout(draw, 0)
    return () => clearTimeout(timer)
  }, [animal])
  return <canvas ref={ref} className="menu-art" width={56} height={64} />
}
