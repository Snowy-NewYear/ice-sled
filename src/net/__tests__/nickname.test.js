// 닉네임 읽기와 '이/가' 고르기 테스트
import { describe, it, expect } from 'vitest'
import { villageName, myName, iGa } from '../nickname.js'

// 가짜 저장소 (getItem만 있으면 된다)
const store = (data) => ({ getItem: (k) => data[k] ?? null })

describe('villageName', () => {
  it('마을 닉네임(nick)을 먼저, 없으면 윷놀이 이름(yut.name)을 쓴다', () => {
    expect(villageName(store({ nick: ' 연진 ', 'yut.name': '윷' }))).toBe('연진')
    expect(villageName(store({ 'yut.name': '윷' }))).toBe('윷')
  })
  it('닉네임이 없거나 빈칸뿐이면 null', () => {
    expect(villageName(store({}))).toBe(null)
    expect(villageName(store({ nick: '   ' }))).toBe(null)
  })
  it('저장소를 못 쓰면 null', () => {
    const broken = { getItem: () => { throw new Error('막힘') } }
    expect(villageName(broken)).toBe(null)
  })
})

describe('myName', () => {
  it('닉네임이 없으면 나', () => {
    expect(myName(store({}))).toBe('나')
    expect(myName(store({ nick: '연진' }))).toBe('연진')
  })
})

describe('iGa', () => {
  it('받침이 없으면 가', () => {
    expect(iGa('친구')).toBe('가')
    expect(iGa('나')).toBe('가')
  })
  it('받침이 있으면 이', () => {
    expect(iGa('연진')).toBe('이')
    expect(iGa('컴퓨터곰')).toBe('이')
  })
  it('한글이 아닌 글자로 끝나면 가', () => {
    expect(iGa('Tom')).toBe('가')
    expect(iGa('곰7')).toBe('가')
  })
})
