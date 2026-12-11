# 얼음 썰매 3D 시점 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 게임 화면을 Three.js 3D 장면으로 바꿔 길 훑기 → 등 뒤 조준 → 박차기 → 위에서 따라가기 시점을 만들고, 힘 게이지에 "과녁 정중앙" 가이드 선을 넣는다.

**Architecture:** 규칙 코드(`src/rules/`)는 `guide.js` 하나만 더한다. 화면 쪽은 순수 계산(`src/ui/camera.js`), Three.js 장면(`src/ui/scene3d.js`), React 연결(`src/ui/GameScreen.jsx`)로 나눈다. 경기 단계(`match.phase`)는 그대로 두고 화면에 "카메라 단계"를 더한다.

**Tech Stack:** React 19, Vite 8, Vitest 5, three ^0.170, Playwright(눈으로 확인용), Python+Pillow+numpy(그림).

**Spec:** `docs/superpowers/specs/2026-12-11-ice-sled-camera-design.md`

## Global Constraints

- `src/rules/match.js`, `physics.js`, `bot.js`, `sheet.js`는 바꾸지 않는다.
- 거리 숫자(m)는 어디에도 보여 주지 않는다. 과녁은 빛기둥으로만 알린다.
- 안개(fog) 없음. 얼음판 끝과 지평선까지 보인다. 하늘은 보라 그라데이션(`#8e80c6` → `#e9def5`).
- 텍스처는 `THREE.NearestFilter`(확대·축소 둘 다). 렌더러 배율은 `Math.min(devicePixelRatio, 2)`.
- 위 시점에서 캐릭터는 눕히고, 등 뒤 시점에서는 세운다 (카메라 기울기에 따라 사이 값).
- 시작 화면과 결과 화면은 바꾸지 않는다.
- 코드 주석은 한국어. 작업마다 `npm test` 통과 후 커밋. 커밋 끝에 저장소의 공동 작성자 두 줄을 붙인다.
- 기존 테스트 53개는 계속 통과해야 한다.

## Review Focus

1. 카메라가 옮겨지는 중(길 훑기 제외)이나 박차기 중의 탭: 무시돼야 한다. 썰매가 두 번 나가면 안 된다. → Task 3 `acceptsTap` 테스트.
2. 컴퓨터 차례: 화살표 흔들기 시계는 카메라가 등 뒤 시점에 도착한 뒤에 시작해야 한다. 그렇지 않으면 화면에 보이기도 전에 조준이 끝난다. → Task 5 Step 3.
3. 썰매가 위쪽 끝으로 빠져 사라지면 따라가기 카메라가 마지막 자리에서 멈춰야 한다 (빈 곳으로 튀지 않게). → Task 3 `followTarget` 테스트.
4. "다시 하기"를 여러 번 누르면 WebGL 화면이 계속 쌓인다 (브라우저 한도 약 16개). 게임 화면을 떠날 때 장면을 정리해야 한다. → Task 4 `dispose`, Task 5 Step 5 확인.
5. 폰을 돌리거나 창 크기가 바뀌면 화면 비율이 깨지지 않아야 한다. → Task 4 `resize`, Task 5 Step 5 확인.

---

### Task 1: 힘 가이드 계산 (`guidePower`)

**Files:**
- Create: `src/rules/guide.js`
- Test: `src/rules/__tests__/guide.test.js`

**Interfaces:**
- Consumes: `launch(owner, {angle, power}, id)`, `simulate(sleds)` (physics.js), `distanceToCenter(sled)` (sheet.js)
- Produces: `guidePower(angle: number): number` — 0~1. 그 각도로 빈 얼음판에 혼자 던졌을 때 과녁 중심에 가장 가깝게 멈추는 힘. 썰매가 판 밖으로 빠지는 힘은 후보에서 뺀다.

- [ ] **Step 1: 실패하는 테스트 쓰기**

```js
test('가이드 힘으로 곧게 던지면 과녁 중심 3칸 안에 멈춘다', () => {
  const p = guidePower(0)
  const [s] = simulate([launch(0, { angle: 0, power: p }, 'g')])
  expect(distanceToCenter(s)).toBeLessThanOrEqual(3)
})
test('비스듬히 던져도 가이드 힘이 중심에 가장 가깝다', () => {
  for (const angle of [-12, 7]) {
    const p = guidePower(angle)
    const at = (q) => { const r = simulate([launch(0, { angle, power: q }, 'g')]); return r.length ? distanceToCenter(r[0]) : Infinity }
    expect(at(p)).toBeLessThanOrEqual(at(p + 0.03))
    expect(at(p)).toBeLessThanOrEqual(at(p - 0.03))
  }
})
test('가이드 힘은 언제나 0~1', () => {
  for (const angle of [-25, 0, 25]) { const p = guidePower(angle); expect(p).toBeGreaterThanOrEqual(0); expect(p).toBeLessThanOrEqual(1) }
})
```

- [ ] **Step 2: `npx vitest run src/rules/__tests__/guide.test.js` → FAIL (모듈 없음)**
- [ ] **Step 3: `guidePower(angle)` 구현** — 0.3~1을 0.02 간격으로 훑어 가장 가까운 힘을 찾고, 그 앞뒤 ±0.02를 0.002 간격으로 다시 훑는다 (bot.js의 거친→고운 찾기와 같은 방식). 판 밖으로 빠진 결과는 거리 무한대로 본다.
- [ ] **Step 4: `npm test` → 모두 PASS**
- [ ] **Step 5: 커밋** `git add src/rules/guide.js src/rules/__tests__/guide.test.js && git commit -m "힘 가이드: 과녁 정중앙에 멈추는 힘 계산"`

### Task 2: 동물 뒷모습 걷기 4장

**Files:**
- Modify: `scripts/make_art.py` (`animals()`)
- Regenerate: `public/art/animals.png` (32×384 → 128×384)

**Interfaces:**
- Produces: `animals.png` 줄 = 동물(`ANIMALS` 순서), 칸 = 뒷모습 걷기 0~3번 그림. 0번 칸은 지금 그림과 같다 (`drawSled`가 그대로 동작).

- [ ] **Step 1:** `animals()`가 걷기 그림 4번째 줄(y 96~128)의 4칸을 모두 `(32*k, 32*i)`에 붙이도록 바꾼다. 맨 위 주석의 크기 설명도 고친다.
- [ ] **Step 2:** `python3 scripts/make_art.py /home/user/snowy-newyear/snow-village` → `animals.png` 크기가 `(128, 384)`인지 Python으로 확인. `board.png`는 바이트까지 같아야 한다(`git diff --stat`에 안 나옴).
- [ ] **Step 3:** `npm test` PASS, 시작 화면 스크린샷에서 토끼 그림이 전과 같은지 확인.
- [ ] **Step 4: 커밋** `"그림: 동물 뒷모습 걷기 4장 (박차기 동작용)"`

### Task 3: 카메라 계산 (`camera.js`)

**Files:**
- Create: `src/ui/camera.js`
- Test: `src/ui/__tests__/camera.test.js`

**Interfaces:**
- Consumes: `START`, `TARGET` (sheet.js)
- Produces:
  - 좌표: 3D 점 `[x, h, z]` = 규칙 좌표 (x, y)에서 `x=x, z=y`, `h`=높이(칸).
  - `View = { pos: [x,h,z], look: [x,h,z] }`
  - `behindView(x, y): View` → `pos [x, 30, y+62]`, `look [x, 2, y-90]`
  - `overheadView(x, y): View` → `pos [x, 250, y+30]`, `look [x, 0, y]`
  - `flyView(t): View` (t 0~1) → t 0~0.6: `pos [50,120,470] look [50,0,300]`에서 `pos [50,120,180] look [50,0,40]`로, t 0.6~1: 거기서 `behindView(START.x, START.y)`로. 각 구간은 `ease` 적용.
  - `ease(t): number` = smoothstep `t*t*(3-2*t)`, t는 0~1로 자른다.
  - `blendView(a, b, t): View` — 위치와 바라보는 점을 `ease(t)`로 섞는다.
  - `tiltFor(view): number` — 0(세움)~1(눕힘). 카메라가 내려다보는 각도가 20° 이하면 0, 70° 이상이면 1, 사이는 비례.
  - `CAMERA_MS = { fly: 2500, push: 600, toTop: 800, result: 800, toBehind: 800 }`
  - `CameraStage = 'fly' | 'aim' | 'push' | 'toTop' | 'follow' | 'result' | 'toBehind'`
  - `acceptsTap(stage): boolean` — `'fly'`(건너뛰기)와 `'aim'`만 true.
  - `followTarget(last, sled): {x, y}` — 썰매가 있으면 그 자리, 없으면(판 밖으로 빠짐) `last`.

- [ ] **Step 1: 실패하는 테스트 쓰기** — 아래 단언을 모두 넣는다.

```js
expect(blendView(behindView(50, 390), overheadView(50, 200), 0)).toEqual(behindView(50, 390))
expect(blendView(behindView(50, 390), overheadView(50, 200), 1)).toEqual(overheadView(50, 200))
expect(flyView(1)).toEqual(behindView(START.x, START.y))
expect(tiltFor(behindView(50, 390))).toBe(0)
expect(tiltFor(overheadView(50, 200))).toBe(1)
for (const s of ['push', 'toTop', 'follow', 'result', 'toBehind']) expect(acceptsTap(s)).toBe(false)
expect(acceptsTap('aim')).toBe(true); expect(acceptsTap('fly')).toBe(true)
expect(followTarget({ x: 40, y: 10 }, undefined)).toEqual({ x: 40, y: 10 })
expect(followTarget({ x: 40, y: 10 }, { x: 42, y: 8 })).toEqual({ x: 42, y: 8 })
```

- [ ] **Step 2: `npx vitest run src/ui/__tests__/camera.test.js` → FAIL**
- [ ] **Step 3: 위 Interfaces 그대로 구현**
- [ ] **Step 4: `npm test` → PASS**
- [ ] **Step 5: 커밋** `"카메라 계산: 시점별 위치, 섞기, 캐릭터 기울기, 탭 받는 단계"`

### Task 4: Three.js 장면 (`scene3d.js`)

**Files:**
- Modify: `package.json` (`npm i three@^0.170`)
- Create: `src/ui/scene3d.js`
- Create (확인용, 커밋 안 함): 저장소 맨 위 `scene-check.html` (Vite 개발 서버가 그대로 띄운다. `.gitignore`에 넣는다)

**Interfaces:**
- Consumes: `tiltFor`, `View` (Task 3); `START`, `TARGET`, `SLED_RADIUS` (sheet.js); `COLORS` (drawSheet.js); `ANIMALS` (character.js); `art/board.png`, `art/animals.png` (Task 2 모양)
- Produces: `createScene3d(canvas, { animals: [string, string] })` → 객체:
  - `setSleds(sleds)` — 규칙의 썰매 배열을 그대로 받는다 (`{id, owner, x, y}`)
  - `setWaiting(owner | null)` — 출발점에 던질 썰매를 보여 줄지 (조준·박차기 중)
  - `setAim(aim | null)` — `{owner, angle}`. 얼음 위 점선 화살표 (출발점에서 14~70칸, 3칸 간격)
  - `setPush(progress | null)` — 0~1. 출발점 캐릭터가 걷기 그림 0→3번을 넘기며 앞으로 2칸 숙였다 돌아온다
  - `render(view)` — 카메라를 view로 두고 그린다. 캐릭터 기울기는 `tiltFor(view)`
  - `resize(width, height)` — CSS 픽셀 크기
  - `dispose()` — 텍스처·재질·모양·렌더러 정리 (`renderer.dispose()`, `forceContextLoss()`)
  - WebGL을 만들 수 없으면 `createScene3d`가 `null`을 돌려준다.
- 장면 내용(설계 5.2): 바닥 판 170×450칸(얼음 왼쪽 위 = (0,0)이 되게 놓는다), 바깥 눈밭 평면 `#f6ecef`, 보라 그라데이션 하늘, 과녁 중심 빛기둥(높이 160, 반지름 6과 2.5인 열린 원기둥 두 개, 아래 `rgba(255,150,190,.9)`에서 위로 투명, 불투명도 0.22/0.45, 더하기 섞기, 깊이 쓰기 끔), 썰매 = 나무 몸통 `#8a5a2b` 12×2×14 + 날 `#4a2e14` 1.4×1×17 두 개 + 주인 색(`COLORS[owner].body`) 좌석 9×1×6, 캐릭터 = 18×18 그림판(알파 0.5 기준으로 자름).
- 시험 장면 코드(`/tmp/claude-0/s/663337579906/scratchpad/mock/index.html`)가 위 값을 쓰고 있다. 참고해도 된다.

- [ ] **Step 1:** `npm i three@^0.170`, `scene3d.js` 구현.
- [ ] **Step 2: 확인** — `scene-check.html`에서 `src/ui/scene3d.js`를 불러 썰매 몇 개를 놓고, 주소의 `?view=` 값에 따라 시점을 고르게 한다. Vite 개발 서버를 띄워 Playwright(390×844, swiftshader)로 `behindView`, `overheadView`, `flyView(0.3)` 세 장을 찍는다. 확인할 것: 그림이 또렷하다, 빛기둥이 보인다, 위 시점 캐릭터가 누워 있다, 지평선까지 보인다.
- [ ] **Step 3:** `npm test`, `npm run build` 통과.
- [ ] **Step 4: 커밋** `"3D 장면: 얼음판·썰매·캐릭터·빛기둥 (Three.js)"`

### Task 5: 게임 화면 연결 + 힘 가이드 게이지

**Files:**
- Modify: `src/ui/GameScreen.jsx`, `src/App.css`
- Modify: `CLAUDE.md` (그림·화면 설명에 3D 한 줄, 설계 문서 링크)

**Interfaces:**
- Consumes: Task 1 `guidePower`, Task 3 전부, Task 4 `createScene3d`
- Produces: 없음 (마지막 화면)

- [ ] **Step 1: 캔버스 교체** — `<canvas className="sheet3d">`를 `.sheet-wrap` 전체 크기로. `useEffect`에서 `createScene3d`를 만들고 정리할 때 `dispose()`. `ResizeObserver`로 `resize`. `null`이면 캔버스 대신 `<p className="card">이 기기에서는 게임을 열 수 없어요</p>`.
- [ ] **Step 2: 카메라 단계** — `live.current`에 `cam: { stage, start, from, follow }`를 더한다. 흐름(설계 5.3 표):
  - 라운드 시작(처음 + `nextRound` 뒤): `fly`. 끝나거나 탭하면 `aim`.
  - 사람 차례 힘 탭 / 컴퓨터 힘 멈춤 → `push`. 이때는 `throwSled`를 부르지 않고 샷을 `cam.pendingShot`에 둔다. `push` 끝(600ms)에 `update(throwSled(...))` 하고 `toTop`(800ms, 출발점 등 뒤 → 썰매 위), 그다음 `follow`.
  - `finishThrow` 뒤: `result`(800ms, `overheadView(TARGET.x, TARGET.y + 40)`). 그다음 경기 단계가 aim이면 `toBehind`(800ms) → `aim`, roundOver면 그대로 두고 라운드 알림.
  - 전환은 `blendView(from, to, ms/CAMERA_MS[stage])`. `from`은 전환 시작 순간의 화면 view.
  - `handleTap`은 맨 앞에서 `acceptsTap(cam.stage)`가 false면 무시한다 (`roundOver`의 다음 라운드 탭은 예외로 지금처럼).
- [ ] **Step 3: 조준 시계** — 화살표 흔들기 `stageStart`는 카메라가 `aim`에 들어선 순간에 다시 잡는다. 컴퓨터의 `chooseShot`도 `aim`에 들어선 뒤에 부른다.
- [ ] **Step 4: 힘 게이지** — HTML 세로 막대(오른쪽 아래). 힘 단계에 들어갈 때 `guidePower(g.angle)`을 `g.guide`에 한 번 저장하고, 막대의 그 높이에 분홍(`#d36f86`) 선과 "과녁" 글자. 막대 채움은 매 프레임 ref로 직접 스타일을 바꾼다 (React 다시 그리기 없이). 방향 단계에서는 숨긴다.
- [ ] **Step 5: 확인** — `npm test`, `npm run build`. Playwright(아이폰 13, swiftshader)로 찍어서 볼 것: 길 훑기 중간, 등 뒤 방향 단계, 힘 단계(가이드 선), 박차기 중, 따라가기, 라운드 알림, 컴퓨터 차례. 그리고 아래를 확인한다.
  - 박차기·전환 중 연타해도 썰매가 하나만 나간다.
  - 결과 화면의 "다시 하기"를 5번 눌러도 콘솔에 WebGL 경고("Too many active WebGL contexts")가 없다.
  - 창 크기를 390×844 → 844×390으로 바꿔도 화면이 찌그러지지 않는다.
  - 컴퓨터와 한 경기를 끝까지 해서 결과 화면이 나온다.
- [ ] **Step 6: 커밋 후 배포** — `CLAUDE.md`에 한 줄 추가 후 커밋 `"게임 화면을 3D로: 길 훑기·등 뒤 조준·박차기·따라가기, 힘 가이드 선"`. `git push origin HEAD:main`, `git push origin stage1`, 배포 실행 성공 확인.
