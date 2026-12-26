// 게임 화면 조각 모양 검사 (수정 요청 2026-12-21)
import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { FirstThrow, aimGuide, LaneInfo } from '../GameScreen.jsx'
import OnlineGameScreen from '../OnlineGameScreen.jsx'
import EmojiButton, { EmojiPicker } from '../EmojiButton.jsx'
import { pondLayout, waitingLayout } from '../pond.js'
import { EMOJIS } from '../../rules/emojis.js'
import ResultScreen from '../ResultScreen.jsx'
import StartScreen from '../StartScreen.jsx'
import { createMatch, throwSled } from '../../rules/match.js'

// 시험 환경에는 브라우저 창(window)이 없어서, 마을 밖에서 연 것처럼 흉내 낸다
globalThis.window ??= globalThis

const names = ['나', '컴퓨터']
const animals = ['rabbit', 'dog']

describe('라운드 시작 "○○ 먼저 던져요"', () => {
  it('아직 아무도 안 던졌으면 먼저 던지는 사람 이름으로 보여 준다', () => {
    const m = createMatch(() => 0.99) // 플레이어 1(컴퓨터)이 먼저
    const html = renderToStaticMarkup(<FirstThrow match={m} names={names} animals={animals} />)
    expect(html).toContain('컴퓨터 먼저 던져요')
    expect(html).toContain('1 라운드')
  })
  it('한 번이라도 던졌으면 보여 주지 않는다', () => {
    const m = throwSled(createMatch(() => 0), { angle: 0, power: 0.5 })
    expect(renderToStaticMarkup(<FirstThrow match={{ ...m, phase: 'aim' }} names={names} animals={animals} />)).toBe('')
  })
})

describe('조준 안내 (얼음 길 가운데)', () => {
  it('방향 단계와 힘 단계 문구', () => {
    expect(aimGuide('angle')).toEqual({ title: '방향 조절', text: '화살표를 보고\n터치하세요!' })
    expect(aimGuide('power')).toEqual({ title: '힘 조절', text: '게이지를 보고\n터치하세요!' })
  })
})

describe('화면 배치', () => {
  it('결과 화면은 가운데 정렬 틀(lobby 아님)이라 위로 쏠리지 않는다', () => {
    const match = { winner: 0, history: [{ round: 1, winner: 0 }, { round: 2, winner: 0 }] }
    const html = renderToStaticMarkup(<ResultScreen match={match} names={names} animal="rabbit" onHome={() => {}} />)
    expect(html).toContain('menu start result')
    expect(html).not.toContain('lobby')
  })
  it('시작 화면은 위쪽 막대 + 아래 메뉴 틀(lobby)', () => {
    expect(renderToStaticMarkup(<StartScreen animal="rabbit" onStart={() => {}} />)).toContain('menu start lobby')
  })
})

describe('이모지', () => {
  const count = (html, re) => (html.match(re) ?? []).length

  it('버튼은 처음에 창이 닫혀 있고, 창에는 이모지 6개가 버튼으로 나온다', () => {
    expect(renderToStaticMarkup(<EmojiButton onSend={() => {}} />)).toContain('aria-expanded="false"')
    const html = renderToStaticMarkup(<EmojiPicker onPick={() => {}} />)
    expect(count(html, /<button/g)).toBe(6)
    for (const { id, label } of EMOJIS) {
      expect(html).toContain(`emoji/${id}.png`)
      expect(html).toContain(`aria-label="${label}"`)
    }
  })

  it('말풍선은 보낸 사람의 남은 썰매 위에 뜨고, 남은 썰매가 줄면 내려온다', () => {
    for (const box of [{ w: 390, h: 844 }, { w: 1280, h: 720 }]) {
      const L = pondLayout(box)
      const topOf = (left) => {
        const m = { ...createMatch(() => 0), left }
        const html = renderToStaticMarkup(<LaneInfo match={m} L={L} animals={animals} names={names} emojis={{ 1: { emoji: 'heart', key: 1 } }} />)
        expect(count(html, /class="emoji-bubble"/g)).toBe(1)
        expect(html).toContain('컴퓨터: 하트')
        const [, x, y] = html.match(/class="emoji-bubble"[^>]*left:([\d.]+)px;top:([\d.]+)px/)
        expect(Number(x)).toBeGreaterThan(L.lane.left + L.lane.width) // 상대는 오른쪽
        return Number(y)
      }
      expect(topOf([3, 3])).toBeLessThan(topOf([3, 1]))
      expect(topOf([3, 1])).toBeLessThan(topOf([3, 0]))
    }
  })

  it('버튼은 친구가 있을 때만: 컴퓨터이거나 나갔으면 없다', () => {
    const draw = (status) => {
      const seats = [{ name: '가', animal: 'rabbit', status: 'playing' }, { name: '나', animal: 'dog', status }]
      const game = { match: createMatch(() => 0), seats, stage: 'angle', lockedAngle: null, turnMsLeft: 15000, standIn: false, lastThrow: null, mySeat: 0 }
      return renderToStaticMarkup(<OnlineGameScreen game={game} send={() => {}} onLeave={() => {}} />)
    }
    expect(draw('playing')).toContain('emoji-btn')
    expect(draw('away')).toContain('emoji-btn')
    for (const s of ['bot', 'left']) expect(draw(s)).not.toContain('emoji-btn')
  })
})

describe('기다리는 썰매 칸', () => {
  it('크기: PC 64, 휴대폰과 눕힌 휴대폰 48 (사용자 결정 2026-12-26). 얼음 길을 가리지 않고 화면 안에 있다', () => {
    for (const [w, h, size] of [[1280, 720, 64], [1920, 1080, 64], [390, 844, 48], [360, 640, 48], [844, 390, 48], [667, 375, 48]]) {
      const L = pondLayout({ w, h })
      const t = waitingLayout(L)
      expect(t.size).toBe(size)
      const half = size / 2 + 5
      expect(t.centers[0] - half).toBeGreaterThanOrEqual(0)
      expect(t.centers[0] + half).toBeLessThan(L.lane.left)
      expect(t.centers[1] - half).toBeGreaterThan(L.lane.left + L.lane.width)
      expect(t.centers[1] + half).toBeLessThanOrEqual(w)
      expect(t.fullTop - 9 - 56).toBeGreaterThan(0) // 말풍선까지 화면 안
    }
  })
})
