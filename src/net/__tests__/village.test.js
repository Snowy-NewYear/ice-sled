// 마을 연결(village.js)과 닉네임 읽기(nickname.js) 자동 검사
import { test, expect } from 'vitest'
import { isInVillage, sendToVillage } from '../village.js'
import { myName } from '../nickname.js'

// 가짜 저장소: 주어진 값만 들어 있다
const storage = (data) => ({ getItem: (k) => (k in data ? data[k] : null) })

test('주소로 바로 열면 마을 밖', () => {
  const win = {}
  win.parent = win
  expect(isInVillage(win)).toBe(false)
})

test('다른 창 안에서 열리면 마을 안', () => {
  expect(isInVillage({ parent: {} })).toBe(true)
})

test('마을 안이면 약속한 모양으로 신호를 보낸다', () => {
  const sent = []
  const win = { parent: { postMessage: (m, o) => sent.push([m, o]) }, location: { origin: 'https://x' } }
  sendToVillage({ type: 'exit' }, win)
  expect(sent).toEqual([[{ sv: 1, type: 'exit' }, 'https://x']])
})

test('닉네임은 마을 이름 → 윷놀이 이름 → "나" 순서로 고른다', () => {
  expect(myName(storage({ nick: '눈사람', 'yut.name': '윷돌이' }))).toBe('눈사람')
  expect(myName(storage({ 'yut.name': '윷돌이' }))).toBe('윷돌이')
  expect(myName(storage({}))).toBe('나')
  expect(myName(storage({ nick: '   ' }))).toBe('나')
})

test('저장소를 못 쓰면 "나"', () => {
  expect(myName(undefined)).toBe('나')
  expect(myName({ getItem: () => { throw new Error('막힘') } })).toBe('나')
})
