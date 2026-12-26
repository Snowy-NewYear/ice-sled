// 마을에서 지금 입은 옷까지 그대로인 "내 모습" 그림.
// 마을(snow-village world/merge/game_look.js)이 옷 입은 내 캐릭터를 한 장에 그려 저장소의 'svlook'에 둔다.
// 이 게임은 마을과 같은 주소라 그대로 읽는다. 없거나 지금 동물·옷과 안 맞으면 옷 없는 기본 동물로 그린다.
//
// svlook = { v:1, a:동물, w:sv_wear2 원문, cw, ch, ox, oy, img }
//   칸 cw×ch, 5칸(서기, 걷기 1~4) × 4줄(앞, 왼쪽, 오른쪽, 뒤). 칸 안 (ox, oy)가 원래 32×32 동물 그림의 왼쪽 위
//   (모자·날개가 몸 밖으로 나와도 안 잘리게 둘레가 있다)
//
// 상대의 옷: 서버는 옷 이름만 알려 준다. 그림은 마을에게 "이 동물에 이 옷"을 물어서 받는다 (마을 안에서 열렸을 때만).
// 그림이 없거나 아직 안 왔으면 옷 없는 기본 동물로 그린다.
import { useSyncExternalStore } from 'react'
import { myAnimal } from './character.js'
import { cleanWear } from '../rules/wear.js'
import { isInVillage, sendToVillage } from './village.js'

// 그릴 때만 쓰는 이름: "나". 상대가 나와 같은 동물이어도 내 옷이 입혀지지 않게, 화면에서는 내 동물 대신 이 이름을 넘긴다.
// (서버에는 지금처럼 진짜 동물 이름을 보낸다)
export const ME = 'me'

// 그릴 때만 쓰는 이름: 옷 입은 상대. '동물|옷' (옷은 rules/wear.js 모양의 글자). 입은 옷이 없으면 동물 이름 그대로
export const dressed = (animal, wear) => (wear ? `${animal}|${wear}` : animal)

// 그림 묶음에서 찾을 진짜 동물 이름
export const realAnimal = (animal) => (animal === ME ? myAnimal() : animal?.split('|')[0])

// 지금 마을에서 입고 있는 옷 (서버에 보낸다). 없으면 빈 글자
export function myWear(storage = globalThis.localStorage) {
  try {
    return cleanWear(storage?.getItem('sv_wear2'))
  } catch {
    return '' // 저장소를 못 쓰는 브라우저
  }
}

// 그림 정보의 모양 검사. 이상하면 null
function checkLook(l) {
  if (!l || l.v !== 1 || typeof l.a !== 'string' || typeof l.w !== 'string') return null
  if (![l.cw, l.ch].every((n) => Number.isInteger(n) && n >= 32 && n <= 128)) return null
  if (![l.ox, l.oy].every((n) => Number.isInteger(n) && n >= 0 && n <= 64)) return null
  if (typeof l.img !== 'string' || !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(l.img)) return null
  return l
}

// 저장된 그림 정보 검사. 옷(w)이 지금 저장된 옷과 다르면(다른 계정·예전 옷) 안 쓴다
export function parseLook(raw, wear) {
  if (!raw) return null
  try {
    const l = checkLook(JSON.parse(raw))
    return l && l.w === (wear ?? '') ? l : null
  } catch {
    return null
  }
}

let cur = null // { data, img, top }

function refresh() {
  let data = null
  try {
    data = parseLook(localStorage.getItem('svlook'), localStorage.getItem('sv_wear2'))
  } catch {
    // 저장소를 못 쓰는 브라우저
  }
  if (!data) cur = null
  else if (cur?.data.img !== data.img || cur.data.a !== data.a) {
    const img = new Image()
    img.src = data.img
    cur = { data, img, top: null }
  }
}

if (typeof window !== 'undefined' && typeof Image !== 'undefined') {
  refresh()
  // 마을이 뒤늦게 그림을 넣거나 바꾸면 바로 반영
  window.addEventListener('storage', refresh)
}

// 마을이 답해 준 상대 그림들: '동물|옷' → { data, img, top }. 물어보고 기다리는 중이면 null
const friends = new Map()
const listeners = new Set() // 그림이 오면 다시 그릴 화면 부품들

// 마을의 답을 받는다. 우리를 연 마을이 보낸, 우리가 물어본 그림만 쓴다
export function takeAnswer(event, win = window) {
  const { data } = event
  if (data?.sv !== 1 || data.type !== 'look' || event.source !== win.parent || event.origin !== win.location.origin) return
  const look = checkLook(data.look)
  const key = look && dressed(look.a, look.w)
  if (!key || !friends.has(key)) return
  const img = new Image()
  img.src = look.img
  friends.set(key, { data: look, img, top: null })
  listeners.forEach((onChange) => onChange())
}

// 마을에게 옷 입은 상대의 그림을 부탁한다. 같은 것은 한 번만 묻는다
export function askLook(key, win = window) {
  if (friends.has(key) || !isInVillage(win)) return
  if (friends.size === 0) win.addEventListener('message', (event) => takeAnswer(event, win))
  friends.set(key, null)
  const cut = key.indexOf('|')
  sendToVillage({ type: 'look', animal: key.slice(0, cut), wear: key.slice(cut + 1) }, win)
}

// 이 동물의 옷 입은 그림 { data, img, top }. 없으면 null (상대 것이면 마을에 물어본다)
function find(animal) {
  if (animal === ME) return cur && cur.data.a === myAnimal() ? cur : null
  if (!animal?.includes('|')) return null
  if (typeof window !== 'undefined') askLook(animal)
  return friends.get(animal) ?? null
}

// 이 동물(ME 또는 옷 입은 상대)의 옷 입은 그림 정보. 없으면 null
export const lookData = (animal) => find(animal)?.data ?? null

// 화면 부품에서 쓰는 lookData: 상대 그림이 늦게 와도 오면 다시 그린다
const subscribe = (onChange) => {
  listeners.add(onChange)
  return () => listeners.delete(onChange)
}
export const useLookData = (animal) => useSyncExternalStore(subscribe, () => lookData(animal), () => null)

// 캔버스에 옷 입은 내 모습을 그린다. (x, y) = 원래 32×32 그림을 그리던 자리, k = 몇 배로 그리는지
// dir: 0 앞 · 1 왼쪽 · 2 오른쪽 · 3 뒤 / frame: 0 서기 · 1~4 걷기. 못 그리면 false
export function drawLook(ctx, animal, dir, frame, x, y, k = 1) {
  const look = find(animal)
  if (!look || !look.img.complete || !look.img.naturalWidth) return false
  const l = look.data
  ctx.drawImage(look.img, frame * l.cw, dir * l.ch, l.cw, l.ch, x - l.ox * k, y - l.oy * k, l.cw * k, l.ch * k)
  return true
}

// 앞모습에서 머리(모자 포함) 꼭대기가 원래 32칸 그림의 몇째 줄인지. 모자가 위로 솟으면 음수. 모르면 null
export function lookTop(animal) {
  const look = find(animal)
  if (!look || !look.img.complete || !look.img.naturalWidth) return null
  const l = look.data
  if (look.top === null) {
    const c = document.createElement('canvas')
    c.width = 16 // 날개는 빼고 머리가 있는 가운데만 본다
    c.height = l.ch
    const g = c.getContext('2d')
    g.drawImage(look.img, l.ox + 8, 0, 16, l.ch, 0, 0, 16, l.ch)
    const d = g.getImageData(0, 0, 16, l.ch).data
    let i = 3
    while (i < d.length && d[i] < 200) i += 4
    look.top = Math.floor(i / 64) - l.oy
  }
  return look.top
}
