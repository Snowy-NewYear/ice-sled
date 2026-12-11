// 3D 장면 (Three.js): 얼음판 바닥, 썰매, 타고 있는 동물, 과녁 빛기둥, 하늘, 조준 화살표
// React를 모른다. 게임 화면(GameScreen.jsx)이 매 프레임 값을 넣고 render(view)를 부른다.
// 좌표: 규칙의 칸 (x, y) → 3D (x, 높이, z=y). 카메라 시점(view)은 camera.js가 계산한다.
import * as THREE from 'three'
import { START, TARGET, SLED_RADIUS } from '../rules/sheet.js'
import { ANIMALS } from '../net/character.js'
import { COLORS } from './drawSheet.js'
import { tiltFor } from './camera.js'

// 배경 그림 board.png: 340×1220 픽셀 = 170×610칸. 얼음 왼쪽 위(규칙 0,0)가 그림의 (35칸, 15칸)
const BOARD = { width: 170, height: 610, left: 35, top: 15 }
const CHAR_SIZE = 18 // 동물 그림판 크기 (칸)
const ARROW = { from: 14, to: 120, gap: 4 } // 조준 점선: 출발점에서 몇 칸부터 몇 칸까지
const SNOW = '#f6ecef'

// 픽셀 그림을 또렷하게 (확대·축소 모두 가장 가까운 점)
function pixelTexture(texture) {
  texture.magFilter = THREE.NearestFilter
  texture.minFilter = THREE.NearestFilter
  texture.generateMipmaps = false
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

// 세로 그라데이션 캔버스 그림 (하늘, 빛기둥)
function gradientTexture(stops) {
  const c = document.createElement('canvas')
  c.width = 4
  c.height = 128
  const g = c.getContext('2d')
  const gr = g.createLinearGradient(0, 0, 0, 128)
  for (const [at, color] of stops) gr.addColorStop(at, color)
  g.fillStyle = gr
  g.fillRect(0, 0, 4, 128)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

const box = (w, h, d, color) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color }))

// 3D 장면을 만든다. WebGL을 쓸 수 없으면 null
export function createScene3d(canvas, { animals }) {
  let renderer
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false })
  } catch {
    return null
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace

  const scene = new THREE.Scene()
  // 하늘: 맵처럼 보라 그라데이션 (안개 없음)
  scene.background = gradientTexture([[0, '#8e80c6'], [1, '#e9def5']])
  const camera = new THREE.PerspectiveCamera(45, 1, 0.5, 3000)

  // 바닥: 넓은 눈밭 + 얼음판 그림
  const loader = new THREE.TextureLoader()
  const snow = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshBasicMaterial({ color: SNOW }))
  snow.rotation.x = -Math.PI / 2
  snow.position.y = -0.05
  scene.add(snow)
  const boardTexture = pixelTexture(loader.load('art/board.png'))
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(BOARD.width, BOARD.height),
    new THREE.MeshBasicMaterial({ map: boardTexture }),
  )
  board.rotation.x = -Math.PI / 2
  board.position.set(BOARD.width / 2 - BOARD.left, 0, BOARD.height / 2 - BOARD.top)
  scene.add(board)

  // 과녁 빛기둥: 위로 갈수록 투명해지는 분홍 빛 (바깥 굵은 기둥 + 안쪽 가는 기둥)
  const beamTexture = gradientTexture([[0, 'rgba(255,240,250,0)'], [1, 'rgba(255,150,190,0.9)']])
  for (const [radius, opacity] of [[6, 0.22], [2.5, 0.45]]) {
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, 160, 24, 1, true),
      new THREE.MeshBasicMaterial({
        map: beamTexture, transparent: true, opacity, depthWrite: false,
        side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      }),
    )
    beam.position.set(TARGET.x, 80, TARGET.y)
    scene.add(beam)
  }

  // 동물 그림 (한 줄 = 동물 하나, 칸 0~3 = 뒷모습 걷기)
  // 썰매마다 쓰는 동물 그림은 원본을 함께 쓴다. 원본을 다 불러온 뒤에 "GPU에 올려라" 표시를 붙여야 보인다
  const riderTextures = new Set()
  let animalsLoaded = false
  const animalSheet = pixelTexture(loader.load('art/animals.png', () => {
    animalsLoaded = true
    for (const t of riderTextures) t.needsUpdate = true
  }))

  // 썰매 하나 (나무 몸통 + 양쪽 날 + 주인 색 좌석 + 동물 그림판)
  function makeSled(owner) {
    const group = new THREE.Group()
    const body = box(SLED_RADIUS * 1.5, 2, SLED_RADIUS * 1.75, '#8a5a2b')
    body.position.y = 1.5
    group.add(body)
    for (const side of [-1, 1]) {
      const runner = box(1.4, 1, SLED_RADIUS * 2.1, '#4a2e14')
      runner.position.set(side * SLED_RADIUS * 0.8, 0.5, 0)
      group.add(runner)
    }
    const seat = box(SLED_RADIUS * 1.1, 1, 6, COLORS[owner].body)
    seat.position.set(0, 3, 1)
    group.add(seat)
    // 그림 원본(source)은 함께 쓰고, 보여 줄 칸만 썰매마다 따로 정한다
    // (clone()은 그림을 다 불러오기 전에 "다시 올려라" 표시를 붙여 경고가 난다)
    const texture = pixelTexture(new THREE.Texture())
    texture.source = animalSheet.source
    riderTextures.add(texture)
    if (animalsLoaded) texture.needsUpdate = true
    texture.repeat.set(1 / 4, 1 / ANIMALS.length)
    const row = Math.max(0, ANIMALS.indexOf(animals[owner]))
    texture.offset.set(0, 1 - (row + 1) / ANIMALS.length)
    const rider = new THREE.Mesh(
      new THREE.PlaneGeometry(CHAR_SIZE, CHAR_SIZE),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.5 }),
    )
    group.add(rider)
    group.userData = { rider, texture, lean: 0 }
    scene.add(group)
    return group
  }

  // 그림판 기울기와 걷기 그림 칸 (tilt: 0 세움 ~ 1 눕힘, frame: 0~3, lean: 앞으로 숙인 칸 수)
  function poseRider(group, tilt, frame, lean) {
    const { rider, texture } = group.userData
    rider.rotation.x = (-Math.PI / 2) * tilt
    // 세웠을 때는 좌석 위에 서 있고, 눕혔을 때는 좌석 위에 납작하게 (머리가 앞쪽)
    rider.position.set(0, 11 + (3.5 - 11) * tilt, 1 + (-3 - 1) * tilt - lean)
    texture.offset.x = frame / 4
  }

  // 지금 보이는 썰매들 (id → 3D 썰매)
  const sleds = new Map()
  let current = [] // 규칙의 썰매 배열
  let waiting = null // 출발점에서 기다리는 썰매의 주인 (없으면 null)
  let push = null // 박차기 진행 0~1 (없으면 null)

  // 조준 점선 (미리 만들어 두고 보이기만 바꾼다)
  const dots = []
  for (let d = ARROW.from; d < ARROW.to; d += ARROW.gap) {
    const dot = box(1.6, 0.2, 1.6, '#ffffff')
    dot.visible = false
    dot.userData.d = d
    scene.add(dot)
    dots.push(dot)
  }

  function setSleds(list) {
    current = list
  }
  function setWaiting(owner) {
    waiting = owner
  }
  function setPush(progress) {
    push = progress
  }
  function setAim(aim) {
    for (const dot of dots) {
      dot.visible = !!aim
      if (!aim) continue
      const rad = (aim.angle * Math.PI) / 180
      const d = dot.userData.d
      dot.position.set(START.x + Math.sin(rad) * d, 0.3, START.y - Math.cos(rad) * d)
      dot.material.color.set(COLORS[aim.owner].body)
    }
  }

  // 썰매 3D를 규칙의 썰매 목록에 맞춘다 (새로 생긴 것 만들기, 없어진 것 지우기)
  function syncSleds(tilt) {
    const list = waiting === null ? current : [...current, { id: '__wait', owner: waiting, x: START.x, y: START.y }]
    const alive = new Set()
    for (const s of list) {
      alive.add(s.id)
      let group = sleds.get(s.id)
      if (!group) {
        group = makeSled(s.owner)
        sleds.set(s.id, group)
      }
      group.position.set(s.x, 0, s.y)
      // 박차기: 기다리는 썰매의 동물이 걷기 그림을 넘기며 앞으로 숙였다 돌아온다
      const pushing = s.id === '__wait' && push !== null
      const frame = pushing ? Math.min(3, Math.floor(push * 4)) : 0
      const lean = pushing ? 2 * Math.sin(Math.PI * push) : 0
      poseRider(group, tilt, frame, lean)
    }
    for (const [id, group] of sleds) {
      if (alive.has(id)) continue
      removeObject(group)
      sleds.delete(id)
    }
  }

  function removeObject(group) {
    scene.remove(group)
    group.traverse((o) => {
      o.geometry?.dispose()
      o.material?.dispose()
    })
    riderTextures.delete(group.userData.texture)
    group.userData.texture?.dispose()
  }

  function render(view) {
    const tilt = tiltFor(view)
    syncSleds(tilt)
    camera.position.set(...view.pos)
    camera.lookAt(...view.look)
    renderer.render(scene, camera)
  }

  function resize(width, height) {
    if (!width || !height) return
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }

  // 화면을 떠날 때: GPU 자원을 모두 돌려준다 (다시 하기를 여러 번 해도 쌓이지 않게)
  function dispose() {
    for (const group of sleds.values()) group.userData.texture?.dispose()
    sleds.clear()
    scene.traverse((o) => {
      o.geometry?.dispose()
      const materials = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []
      for (const m of materials) {
        m.map?.dispose()
        m.dispose()
      }
    })
    scene.background?.dispose?.()
    boardTexture.dispose()
    animalSheet.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
  }

  return { setSleds, setWaiting, setAim, setPush, render, resize, dispose }
}
