// 게임 화면 조각 모양 검사 (수정 요청 2026-12-21)
import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { FirstThrow, aimGuide } from '../GameScreen.jsx'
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
