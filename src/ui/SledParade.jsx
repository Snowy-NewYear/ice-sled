// 썰매 행렬: 화면 전체에 깔린 캔버스. 동물들이 썰매를 타고 상하좌우 랜덤한 쪽에서 나타나 슝 지나간다
// ("서버에 연결하는 중" 화면, 사용자 요청 2026-12-18: 마을 로딩 화면에서 캐릭터들이 걸어다니는 것처럼)
// 글씨·버튼 뒤에 깔리고, 누르는 것은 막지 않는다 (pointer-events: none)
import { useEffect, useRef } from 'react'
import { ANIMALS } from '../net/character.js'
import { drawLook, realAnimal } from '../net/look.js'
import { FACES, SLED_H, SLED_W, nextGap, pickSled, sledAt } from './parade.js'

// 그림 불러오기 (페이지 주소 기준)
function load(src) {
  const img = new Image()
  img.src = src
  return img
}
const ready = (img) => img.complete && img.naturalWidth > 0

export default function SledParade({ first }) {
  const ref = useRef(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas.getContext('2d')
    const animals = load('art/parade-animals.png')
    const sleds = load('art/parade-sleds.png')
    // 동작 줄이기를 켠 사람에게는 썰매를 움직이지 않는다 (아무것도 지나가지 않음)
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

    let scale = 3 // 그림 1픽셀을 화면 몇 픽셀로 (화면 크기에 맞춰 아래에서 정함)
    let w = 0
    let h = 0
    // 캔버스를 화면 크기에 맞춘다: 그림 픽셀 기준으로 작게 그리고 CSS로 또렷하게 키운다
    const fit = () => {
      const box = canvas.getBoundingClientRect()
      scale = Math.max(2, Math.round(Math.min(box.width, box.height) / 260)) // 폰 2배, PC 3배쯤
      w = Math.ceil(box.width / scale)
      h = Math.ceil(box.height / scale)
      canvas.width = w
      canvas.height = h
    }
    fit()
    const watcher = new ResizeObserver(fit)
    watcher.observe(canvas)

    let list = [] // 지금 지나가는 썰매들
    let wait = 0.2 // 다음 썰매까지 남은 시간 (첫 썰매는 바로)
    let firstDone = false // 첫 썰매에는 내 동물이 탄다

    const draw = (s) => {
      const { x, y } = sledAt(s)
      const px = Math.round(x)
      const py = Math.round(y)
      // 지나온 자리에 남는 얇은 썰매 자국 (뒤로 갈수록 흐리게)
      const back = { x: Math.sign(s.from.x - s.to.x), y: Math.sign(s.from.y - s.to.y) }
      for (let i = 4; i < 40; i++) {
        ctx.fillStyle = `rgba(255, 255, 255, ${0.75 * (1 - i / 40)})`
        if (back.y === 0) {
          ctx.fillRect(px + back.x * i, py + 7, 1, 1)
          ctx.fillRect(px + back.x * i, py + 9, 1, 1)
        } else {
          ctx.fillRect(px - 12, py + 8 + back.y * i, 1, 1)
          ctx.fillRect(px + 11, py + 8 + back.y * i, 1, 1)
        }
      }
      // 그림자
      ctx.fillStyle = 'rgba(90, 120, 170, 0.25)'
      ctx.fillRect(px - 15, py + 9, 30, 2)
      // 썰매 (마을 연못과 같은 자리 맞춤: 썰매 위에 동물이 앉는다)
      ctx.drawImage(sleds, 0, s.sled * SLED_H, SLED_W, SLED_H, px - 17, py - 6, SLED_W, SLED_H)
      // 동물: 가는 쪽을 본다. 가끔 살짝 들썩
      const row = Math.max(0, ANIMALS.indexOf(realAnimal(s.animal)))
      const bob = Math.sin(s.age * 9) > 0.6 ? -1 : 0
      if (drawLook(ctx, s.animal, FACES[s.dir], 0, px - 16, py - 28 + bob)) return // 나: 마을에서 입은 옷까지
      ctx.drawImage(animals, FACES[s.dir] * 32, row * 32, 32, 32, px - 16, py - 28 + bob, 32, 32)
    }

    let id
    let last = performance.now()
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 0.1) // 다른 탭에 갔다 오면 한꺼번에 움직이지 않게
      last = now
      if (!still && ready(animals) && ready(sleds) && w > 0) {
        wait -= dt
        if (wait <= 0) {
          // 지금 지나가는 썰매와 길이 겹치지 않는 썰매만 내보낸다. 마땅한 길이 없으면 0.3초 뒤에 다시 본다
          const s = pickSled(w, h, list, Math.random, firstDone ? null : first)
          if (s) {
            list.push(s)
            firstDone = true
            wait = nextGap()
          } else wait = 0.3
        }
        for (const s of list) s.age += dt
        list = list.filter((s) => !sledAt(s).done)
        ctx.clearRect(0, 0, w, h)
        ctx.imageSmoothingEnabled = false
        // 아래쪽 썰매가 앞에 보이도록 위에서부터 그린다
        for (const s of [...list].sort((a, b) => sledAt(a).y - sledAt(b).y)) draw(s)
      }
      id = requestAnimationFrame(loop)
    }
    id = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(id)
      watcher.disconnect()
    }
  }, [first])

  return <canvas ref={ref} className="sled-parade" aria-hidden="true" />
}
