// 시작 화면과 게임 방법 창 모양 검사 (수정 요청 2026-12-20)
import { describe, it, expect } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import StartScreen from '../StartScreen.jsx'
import Tutorial from '../Tutorial.jsx'

// 시험 환경에는 브라우저 창(window)이 없어서, 마을 밖에서 연 것처럼 흉내 낸다
globalThis.window ??= globalThis

describe('시작 화면', () => {
  const html = renderToStaticMarkup(<StartScreen animal="rabbit" onStart={() => {}} />)
  it('위쪽 막대에 톱니바퀴와 게임 이름이 있다', () => {
    const bar = html.slice(html.indexOf('start-bar'), html.indexOf('</header>'))
    expect(bar).toContain('gear-btn')
    expect(bar).toContain('얼음 썰매')
  })
  it('아래 메뉴는 게임 방법 · 친구와 하기 · 컴퓨터와 하기 차례로, 모두 같은 모양', () => {
    const menu = html.slice(html.indexOf('start-menu'))
    const labels = ['게임 방법', '친구와 하기', '컴퓨터와 하기']
    const at = labels.map((l) => menu.indexOf(l))
    expect(at.every((i) => i > 0)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
    expect(menu.match(/btn btn-start/g)).toHaveLength(3)
  })
  it('과녁 안내 글과 로그인 안내 글은 없다', () => {
    expect(html).not.toContain('과녁 중심에')
    expect(html).not.toContain('로그인하면')
  })
})

describe('게임 방법 창', () => {
  const html = renderToStaticMarkup(<Tutorial animals={['rabbit', 'cat']} onClose={() => {}} />)
  it('쪽수(1/5)와 쪽 점이 없다', () => {
    expect(html).toContain('게임 방법')
    expect(html).not.toMatch(/\d\/\d/)
    expect(html).not.toContain('tut-dots')
  })
})
