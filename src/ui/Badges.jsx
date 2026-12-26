// 작은 픽셀 그림들: 동물 앞모습, 승리 메달, 왕관, 반짝이, 땀방울
// (사용자 피드백 2026-12-18: "라운드 승리·전체 승리 표기가 밤티, ☆이 너무 작고 안 보임, 남은 말은 네모 대신 캐릭터로")
import { ANIMALS } from '../net/character.js'
import { realAnimal, useLookData } from '../net/look.js'

// 동물 앞모습 (눈꽃마을 그림 public/art/parade-animals.png의 첫 칸). size: 화면 크기(px), 32의 배수면 가장 또렷하다
export function AnimalFace({ animal, size = 32, className = '' }) {
  const look = useLookData(animal)
  if (look) {
    // 마을에서 입은 옷까지. 자리는 그대로 size×size이고, 모자·날개는 자리 밖으로 나온다
    const k = size / 32
    const clipPath = size <= 40 ? `inset(-${size}px -1px 0)` : undefined // 작은 얼굴은 날개가 옆 글자를 가리지 않게 옆만 자른다
    return (
      <span className={`animal-face ${className}`} aria-hidden="true" style={{ position: 'relative', width: size, height: size, clipPath }}>
        <span
          className="animal-look"
          style={{
            left: -look.ox * k,
            top: -look.oy * k,
            width: look.cw * k,
            height: look.ch * k,
            backgroundImage: `url(${look.img})`,
            backgroundSize: `${look.cw * 5 * k}px ${look.ch * 4 * k}px`,
          }}
        />
      </span>
    )
  }
  const row = Math.max(0, ANIMALS.indexOf(realAnimal(animal)))
  return (
    <span
      className={`animal-face ${className}`}
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        backgroundImage: 'url(art/parade-animals.png)', // 페이지 주소 기준
        backgroundSize: `${size * 4}px ${size * 12}px`,
        backgroundPosition: `0 ${-row * size}px`,
      }}
    />
  )
}

// 앞모습 그림에서 머리(귀 포함) 꼭대기가 몇째 줄인지 (32칸 중, ANIMALS 순서). 왕관을 머리 위에 얹을 때 쓴다
export const HEAD_TOP = [1, 5, 4, 2, 2, 1, 1, 5, 1, 1, 1, 5]

// 글자 그림(한 글자 = 한 칸)을 SVG 네모들로 바꾼다. colors: 글자 → 색
function Pixels({ rows, colors, className, title }) {
  const w = rows[0].length
  const h = rows.length
  const rects = []
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (colors[ch]) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={colors[ch]} />)
    }),
  )
  return (
    <svg className={className} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges" aria-hidden={title ? undefined : 'true'} role={title ? 'img' : undefined}>
      {title && <title>{title}</title>}
      {rects}
    </svg>
  )
}

// 승리 메달 (13×15칸): 위에 리본, 아래 동그란 메달. won이면 금메달(리본은 그 사람 색), 아니면 회색 빈 메달
const MEDAL = [
  '..RR.....RR..',
  '..RD.....DR..',
  '...RR...RR...',
  '...RD...DR...',
  '....RR.RR....',
  '....RRRRR....',
  '...ooooooo...',
  '..ohhyyyyyo..',
  '.ohyyrrryyyo.',
  '.oyyrsssryyo.',
  '.oyyrsssryyo.',
  '.oyyrsssrydo.',
  '.oyyyrrrrydo.',
  '..oyyyyyddo..',
  '...ooooooo...',
]
export function Medal({ won, color }) {
  const colors = won
    ? { R: color.body, D: color.dark, o: '#8a4a12', h: '#fff2b0', y: '#ffd23f', r: '#e0a43a', s: '#ffe680', d: '#d08a2a' }
    : { R: '#cfc8da', D: '#b3abc2', o: '#a49cb8', h: '#f6f3fa', y: '#e6e1ee', r: '#cfc8da', s: '#ece8f3', d: '#d6d0e0' }
  return <Pixels rows={MEDAL} colors={colors} className={`medal ${won ? 'won' : ''}`} title={won ? '이긴 라운드' : '아직 못 이긴 라운드'} />
}

// 왕관 (13×9칸): 결과 화면에서 이긴 동물 머리 위
const CROWN = [
  '.y....y....y.',
  'oyo..oyo..oyo',
  'oyyo.oyo.oyyo',
  'oyyyoyyyoyyyo',
  'oyyyyyyyyyyyo',
  'ohyryybyyryyo',
  'oyyyyyyyyyyyo',
  'odddddddddddo',
  'ooooooooooooo',
]
export function Crown({ className = '' }) {
  return <Pixels rows={CROWN} colors={{ o: '#7a4410', y: '#ffd23f', h: '#fff2b0', d: '#e0a43a', r: '#e5677a', b: '#5b7fd6' }} className={`crown ${className}`} />
}

// 반짝이 (5×5칸 십자 별)
const SPARK = ['..y..', '..y..', 'yyWyy', '..y..', '..y..']
export function Sparkle({ className = '', style }) {
  return (
    <span className={`sparkle ${className}`} style={style} aria-hidden="true">
      <Pixels rows={SPARK} colors={{ y: '#ffd23f', W: '#fffbe8' }} />
    </span>
  )
}

// 땀방울 (4×6칸): 결과 화면에서 진 동물 옆
const DROP = ['.b..', '.bb.', 'bbbb', 'blbb', 'bbbb', '.bb.']
export function SweatDrop({ className = '' }) {
  return <Pixels rows={DROP} colors={{ b: '#7fb6ea', l: '#e8f4ff' }} className={`sweat ${className}`} />
}

// 라운드 이름: 1~3 라운드, 그 뒤는 승부차기
export const roundName = (round) => (round > 3 ? `승부차기${round > 4 ? ` ${round - 3}` : ''}` : `${round} 라운드`)
