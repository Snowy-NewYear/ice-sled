// 효과음 알아내기(sfxEvents), 소리 설정 저장(settings), 마을 음악 신호(askVillageMusic) 자동 검사
import { describe, it, expect } from 'vitest'
import { sfxEvents } from '../sfxEvents.js'
import { loadSettings, saveSettings } from '../settings.js'
import { askVillageMusic } from '../../net/village.js'
import { step, launch } from '../../rules/physics.js'

// 썰매가 멈출 때까지 계산하면서 나온 소리를 모두 모은다
function soundsOf(sleds, maxSteps = 2000) {
  const heard = new Set()
  for (let i = 0; i < maxSteps; i++) {
    const next = step(sleds)
    for (const e of sfxEvents(sleds, next)) heard.add(e)
    sleds = next
  }
  return heard
}

describe('sfxEvents: 부딪힘과 벽 튕김 찾기', () => {
  it('곧게 미끄러지기만 하면 아무 소리도 없다', () => {
    expect(soundsOf([launch(0, { angle: 0, power: 0.5 }, 'a')]).size).toBe(0)
  })

  it('비스듬히 세게 던지면 옆 벽에 튕기는 소리', () => {
    expect(soundsOf([launch(0, { angle: 35, power: 0.8 }, 'a')]).has('wall')).toBe(true)
  })

  it('앞에 서 있는 썰매를 맞히면 부딪히는 소리', () => {
    const stopped = { id: 'b', owner: 1, x: 50, y: 300, vx: 0, vy: 0 }
    const heard = soundsOf([stopped, launch(0, { angle: 0, power: 0.7 }, 'a')])
    expect(heard.has('hit')).toBe(true)
  })
})

describe('소리 설정 저장', () => {
  const memory = () => {
    const data = {}
    return { getItem: (k) => data[k] ?? null, setItem: (k, v) => (data[k] = v) }
  }

  it('처음에는 효과음·배경음 크기 최대', () => {
    expect(loadSettings(memory())).toEqual({ sfx: 1, bgm: 1 })
  })

  it('바꾼 효과음·배경음 크기는 다음에 열어도 그대로', () => {
    const st = memory()
    saveSettings({ sfx: 0.4, bgm: 0.25 }, st)
    expect(loadSettings(st)).toEqual({ sfx: 0.4, bgm: 0.25 })
  })

  it('예전 켜기/끄기로 저장한 효과음은 켜짐 1, 꺼짐 0', () => {
    const st = memory()
    st.setItem('sled.settings', JSON.stringify({ sfx: false, bgm: true }))
    expect(loadSettings(st).sfx).toBe(0)
    st.setItem('sled.settings', JSON.stringify({ sfx: true, bgm: true }))
    expect(loadSettings(st).sfx).toBe(1)
  })

  it('예전 켜기/끄기로 저장한 배경음도 켜짐 1, 꺼짐 0', () => {
    const st = memory()
    st.setItem('sled.settings', JSON.stringify({ sfx: 1, bgm: false }))
    expect(loadSettings(st).bgm).toBe(0)
    st.setItem('sled.settings', JSON.stringify({ sfx: 1, bgm: true }))
    expect(loadSettings(st).bgm).toBe(1)
  })

  it('저장소를 못 쓰면 모두 켜짐', () => {
    expect(loadSettings({ getItem: () => { throw new Error('막힘') } })).toEqual({ sfx: 1, bgm: 1 })
  })
})

describe('마을 음악 신호', () => {
  it('마을 안이면 bgm 신호를 보내고, 맵의 답(on)을 전해 준다', () => {
    const sent = []
    let listener = null
    const parent = { postMessage: (m) => sent.push(m) }
    const win = { parent, location: { origin: 'https://x' }, addEventListener: (_, f) => (listener = f) }
    const answers = []
    askVillageMusic((on) => answers.push(on), win)
    expect(sent).toEqual([{ sv: 1, type: 'bgm' }])
    listener({ source: {}, data: { sv: 1, type: 'bgm', on: false } }) // 맵이 아닌 곳의 신호는 무시
    listener({ source: parent, data: { sv: 1, type: 'bgm', on: false } })
    expect(answers).toEqual([false])
  })

  it('마을 밖이면 아무것도 하지 않는다', () => {
    const win = {}
    win.parent = win
    askVillageMusic(() => {}, win)
  })
})
