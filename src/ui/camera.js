// 카메라 계산 (화면 모양을 모르는 순수 계산)
// 3D 점은 [x, h, z]: x와 z는 규칙의 칸 좌표 (x, y)와 같고, h는 얼음 위 높이(칸)다.
// View = { pos: 카메라 자리, look: 카메라가 바라보는 점 }
import { START } from '../rules/sheet.js'

// 카메라 단계마다 걸리는 시간 (ms)
// ("카메라 전환이 너무 빠르다"는 피드백으로 길 훑기 2.5초 → 5초, 시점 전환 0.8초 → 1.4초)
// 길 훑기 6초 = 처음 1초 멈춤 + 5초 이동 ("시작하자마자 갑자기 움직인다"는 피드백)
export const CAMERA_MS = { fly: 6000, push: 600, toTop: 1400, result: 1400, toBehind: 1400 }

// 0~1을 부드럽게 (처음과 끝을 천천히). 범위 밖은 자른다
export function ease(t) {
  const c = Math.min(1, Math.max(0, t))
  return c * c * (3 - 2 * c)
}

// 던질 캐릭터 등 뒤에서 앞(과녁 쪽)을 보는 시점
export function behindView(x, y) {
  return { pos: [x, 42, y + 58], look: [x, 0, y - 120] }
}

// 위에서 내려다보는 시점 (썰매 따라가기)
export function overheadView(x, y) {
  return { pos: [x, 250, y + 30], look: [x, 0, y] }
}

const mixPoint = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)

// 두 시점을 t(0~1)만큼 부드럽게 섞는다
export function blendView(a, b, t) {
  const e = ease(t)
  if (e === 0) return a
  if (e === 1) return b
  return { pos: mixPoint(a.pos, b.pos, e), look: mixPoint(a.look, b.look, e) }
}

// 길 훑기 (t 0~1): 출발점 위 → 과녁 위로 날아간 다음 → 출발점 등 뒤로 내려온다
const FLY_START = { pos: [50, 120, START.y + 80], look: [50, 0, START.y - 90] }
const FLY_TARGET = { pos: [50, 120, 180], look: [50, 0, 40] }
const FLY_SPLIT = 0.6
const FLY_HOLD_MS = 1000 // 시작할 때 멈춰 있는 시간
export function flyView(rawT) {
  // 멈춤 시간이 지나기 전에는 첫 자리에 그대로, 그 뒤 남은 시간을 0~1로 다시 잰다
  const hold = FLY_HOLD_MS / CAMERA_MS.fly
  const t = Math.max(0, (rawT - hold) / (1 - hold))
  if (t < FLY_SPLIT) return blendView(FLY_START, FLY_TARGET, t / FLY_SPLIT)
  return blendView(FLY_TARGET, behindView(START.x, START.y), (t - FLY_SPLIT) / (1 - FLY_SPLIT))
}

// 캐릭터 그림판을 얼마나 눕힐지: 0 = 세움, 1 = 눕힘
// 카메라가 내려다보는 각도가 20° 이하면 세우고, 70° 이상이면 눕히고, 사이는 비례
export function tiltFor(view) {
  const [px, ph, pz] = view.pos
  const [lx, lh, lz] = view.look
  const down = (Math.atan2(ph - lh, Math.hypot(px - lx, pz - lz)) * 180) / Math.PI
  return Math.min(1, Math.max(0, (down - 20) / 50))
}

// 탭을 받는 카메라 단계: 길 훑기(건너뛰기)와 조준 때만
export function acceptsTap(stage) {
  return stage === 'fly' || stage === 'aim'
}

// 따라갈 자리: 썰매가 있으면 그 자리, 판 밖으로 빠져 없어졌으면 마지막 자리
export function followTarget(last, sled) {
  return sled ? { x: sled.x, y: sled.y } : last
}
