# 얼음 썰매 게임 1단계 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 폰 하나로 1대1(친구 번갈아 / 컴퓨터) 썰매 게임을 3판 2승 + 승부차기까지 끝까지 할 수 있게 만든다.

**Architecture:** 물리(미끄러짐·충돌·벽)와 경기 진행(차례·라운드·승부)은 화면을 모르는 순수 코드(`src/rules/`)로 만들고 Vitest로 검사한다. 화면(`src/ui/`)은 React이고, 얼음판은 캔버스에 그린다. 화면은 규칙 코드의 `step`을 매 프레임 불러서 움직임을 보여 줄 뿐, 결과를 따로 계산하지 않는다. 2단계에서 서버가 같은 규칙 코드를 쓸 수 있게 하기 위해서다.

**Tech Stack:** Node 24, React 19, Vite 8, Vitest 5 (윷놀이 `yut-game`과 같은 버전), GitHub Pages 배포

**Spec:** `docs/superpowers/specs/2026-12-09-ice-sled-design.md`

## Global Constraints

- 코드에는 한국어 주석을 단다. 개발자는 코딩 초보다.
- 규칙 코드(`src/rules/`)는 React, `window`, `document`, 캔버스를 쓰지 않는다. `Math.random`은 인자로 받는다(테스트에서 고정할 수 있게).
- 화면은 세로. 내 썰매(첫 번째 플레이어) 빨강 `#e0524f`, 상대 파랑 `#3d6fd1`.
- 스타일: 픽셀아트, 마을 스타일 가이드(두루마리 종이, 갈색 현판, 금색 테두리, 글씨 Noto Sans KR).
- `vite.config.js`의 `base: './'` (마을 안 어느 주소에서도 동작하게).
- 요청하지 않은 기능(소리, 로그인, 전적, 난이도, 시간 제한)은 넣지 않는다.
- 잘 동작하는 상태마다 커밋한다. 커밋 메시지는 한국어.

## 정해 둔 숫자 (모든 태스크가 같이 쓴다, `src/rules/sheet.js`)

단위는 "칸"(화면 픽셀이 아니다). y는 아래로 갈수록 커진다(캔버스와 같다).

| 이름 | 값 | 뜻 |
|---|---|---|
| `SHEET` | `{ width: 100, height: 420 }` | 얼음판 크기 |
| `TARGET` | `{ x: 50, y: 70, rings: [24, 16, 8] }` | 과녁 중심과 원 반지름(바깥→안). 과녁 안 = 중심까지 거리 ≤ 24 |
| `START` | `{ x: 50, y: 390 }` | 출발 자리 |
| `SLED_RADIUS` | `5` | 썰매(동그라미) 반지름 |
| `FRICTION` | `30` | 감속(칸/초²) |
| `MAX_SPEED` | `170` | 힘 1일 때 속도(칸/초). 곧게 최대 힘이면 위쪽 끝을 넘어 떨어진다 |
| `WALL_BOUNCE` | `0.7` | 벽에 튕길 때 남는 속도 비율 |
| `SLED_BOUNCE` | `0.9` | 썰매끼리 부딪힐 때 반발 |
| `STOP_SPEED` | `0.5` | 이보다 느리면 멈춘 것으로 본다 |
| `MAX_ANGLE` | `25` | 조준 각도 범위 ±25° (0 = 똑바로 위) |
| `DT` | `1 / 120` | 물리 한 걸음 시간(초). 항상 이 값으로 계산해서 결과가 매번 같다 |
| `SLEDS_PER_ROUND` | `3` | 라운드마다 한 사람 썰매 수 |
| `SHOOTOUT_SLEDS` | `1` | 승부차기 썰매 수 |

참고: 곧게 힘 `p`로 던지면 멈출 때까지 가는 거리는 `(p*170)² / (2*30)`. 과녁 중심(320칸 위)은 힘 약 0.815.

## Review Focus

1. **창을 내렸다 다시 열기**: 썰매가 움직이는 중에 다른 앱으로 갔다 오면 프레임 사이 시간이 몇 초가 된다. 한 프레임에 계산할 시간은 최대 0.1초로 자른다(Task 7에서 확인).
2. **겹친 채 출발**: 출발 자리 근처로 밀려 온 썰매가 있는데 새 썰매를 던지면 처음부터 겹친다. 물리가 둘을 떼어 놓아야 하고 멈춰야 한다(Task 3 테스트).
3. **벽 모서리에 끼인 썰매**: 썰매 여러 개가 벽과 모서리에 몰려도 숫자가 깨지거나(NaN) 끝없이 움직이면 안 된다. `simulate`는 항상 멈춘 상태를 돌려준다(Task 3 테스트).
4. **연타**: 썰매가 움직이는 중이나 컴퓨터 차례에 화면을 눌러도 던져지면 안 된다(Task 7, 8에서 확인).
5. **화면 크기**: 세로 폰, PC 가로 창, 마을 안 창 모두에서 얼음판 전체가 잘리지 않고 보여야 한다(Task 7에서 확인).

---

### Task 1: 프로젝트 뼈대

**Files:**
- Create: `package.json`, `vite.config.js`, `index.html`, `.gitignore`, `CLAUDE.md`, `src/main.jsx`, `src/App.jsx`, `src/App.css`, `.github/workflows/deploy.yml`
- Test: `src/rules/__tests__/smoke.test.js`

**Interfaces:**
- Produces: `npm run dev`, `npm test`, `npm run build`가 동작하는 빈 프로젝트

- [ ] **Step 1:** `package.json` — 윷놀이와 같은 형태. `"type": "module"`, scripts `dev: vite`, `build: vite build`, `preview: vite preview`, `test: vitest run`. dependencies `react ^19.3.1`, `react-dom ^19.3.1`. devDependencies `@vitejs/plugin-react ^6.3.0`, `vite ^8.3.8`, `vitest ^5.1.1`. `engines.node: 24.x`, `private: true`.
- [ ] **Step 2:** `vite.config.js` — react 플러그인, `base: './'`, `test.environment: 'node'`. `.gitignore`는 윷놀이 것과 같다(node_modules, dist, .superpowers, .env*).
- [ ] **Step 3:** `index.html` — `lang="ko"`, 제목 "얼음 썰매", viewport는 윷놀이와 같다. Noto Sans KR 글꼴을 Google Fonts에서 불러온다. `#root`에 `src/main.jsx`.
- [ ] **Step 4:** `src/main.jsx`, `src/App.jsx` — App은 지금은 "얼음 썰매" 제목만 보인다.
- [ ] **Step 5:** `CLAUDE.md` — 이 프로젝트 소개, 작업 방식(윷놀이 CLAUDE.md의 "작업 방식"과 같은 5줄), 개발 단계(1단계 한 폰 / 2단계 온라인 / 나중 전적), 규칙 요약과 설계 문서 경로, "규칙 코드와 화면 코드를 분리할 것".
- [ ] **Step 6:** `.github/workflows/deploy.yml` — 윷놀이의 deploy.yml에서 `env:`(서버·Supabase 주소) 줄만 뺀 것. main에 올리면 테스트 → 빌드 → Pages 배포.
- [ ] **Step 7:** 스모크 테스트 `test('테스트가 돈다', () => expect(1 + 1).toBe(2))`
- [ ] **Step 8:** `npm install && npm test && npm run build` → 테스트 1개 통과, `dist/` 생성
- [ ] **Step 9:** 커밋 `프로젝트 뼈대: React + Vite + Vitest, 배포 설정`

### Task 2: 얼음판 숫자와 썰매 움직임(마찰·벽·떨어짐)

**Files:**
- Create: `src/rules/sheet.js`, `src/rules/physics.js`
- Test: `src/rules/__tests__/physics.test.js`

**Interfaces:**
- Produces (`sheet.js`): 위 표의 상수 전부, `distanceToCenter(sled) -> number`, `inTarget(sled) -> boolean` (거리 ≤ `TARGET.rings[0]`)
- Produces (`physics.js`):
  - 썰매 모양: `{ id: string, owner: 0 | 1, x, y, vx, vy }` (owner 0 = 첫 번째 플레이어)
  - `launch(owner: 0|1, shot: { angle: number, power: number }, id: string) -> Sled` — `START`에서 출발, 속도 `power * MAX_SPEED`, `vx = sin(angle°) * 속도`, `vy = -cos(angle°) * 속도`. angle은 `±MAX_ANGLE`, power는 0~1로 자른다.
  - `step(sleds: Sled[], dt = DT) -> Sled[]` — 새 배열을 돌려준다(입력을 바꾸지 않는다). 이번 태스크는 이동, 마찰, 옆벽·아래벽 튕김, 위쪽 끝을 넘으면(`y < -SLED_RADIUS`) 배열에서 뺀다.
  - `isSettled(sleds) -> boolean`

- [ ] **Step 1: 실패하는 테스트 쓰기** (`physics.test.js`, 여러 번 `step`을 부르는 도우미 `run(sleds, seconds)`를 테스트 파일 안에 둔다)
  - `'곧게 던지면 계산한 거리만큼 가서 멈춘다'`: `launch(0, {angle:0, power:0.6}, 'a')`를 멈출 때까지 → `x`는 50, `y`는 `390 - (0.6*170)**2/60` ± 1, `isSettled` true
  - `'최대 힘으로 곧게 던지면 위쪽 끝으로 떨어져 사라진다'`: power 1 → 결과 배열 길이 0
  - `'옆벽에 맞으면 튕겨 나온다'`: angle 25, power 0.9 → 움직이는 동안 언제나 `SLED_RADIUS ≤ x ≤ 100 - SLED_RADIUS`, 그리고 `vx`가 양수에서 음수로 바뀌는 순간이 있다
  - `'벽에 튕기면 속도가 줄어든다'`: `{x: 94, y: 200, vx: 50, vy: 0}`를 한 번 벽에 맞힌 직후 `|vx|` ≈ 35 (± 2)
  - `'아래벽에서도 튕긴다'`: `{x: 50, y: 400, vx: 0, vy: 60}` → 뒤에 `vy < 0`, 썰매가 남아 있다
  - `'각도와 힘은 범위로 잘린다'`: `launch(0, {angle: 90, power: 2}, 'a')` → 속도 170, 각도 25°
  - `inTarget`: `{x:50,y:70}` true, `{x:50,y:94}` true, `{x:50,y:95}` false
- [ ] **Step 2:** `npx vitest run src/rules/__tests__/physics.test.js` → 실패 (모듈 없음)
- [ ] **Step 3:** `sheet.js`, `physics.js` 구현. 마찰은 속도 크기에서 `FRICTION*dt`를 빼고 방향은 그대로, 0 밑이면 0. `STOP_SPEED`보다 느려지면 속도 0. 벽은 넘어간 만큼 안으로 되돌리고 그 방향 속도를 뒤집어 `WALL_BOUNCE`를 곱한다.
- [ ] **Step 4:** 같은 명령 → 모두 통과
- [ ] **Step 5:** 커밋 `썰매 물리: 미끄러짐, 마찰, 벽 튕김, 떨어짐`

### Task 3: 썰매끼리 충돌과 끝까지 계산하기

**Files:**
- Modify: `src/rules/physics.js`
- Test: `src/rules/__tests__/collision.test.js`

**Interfaces:**
- Consumes: Task 2의 `step`, `launch`, `isSettled`
- Produces: `step`이 충돌도 처리한다. `simulate(sleds: Sled[], maxSeconds = 30) -> Sled[]` — 멈출 때까지 `step(…, DT)`를 반복한다. `maxSeconds`가 지나도 안 멈추면 모든 속도를 0으로 만들어 돌려준다. 결과는 언제나 `isSettled` true.

- [ ] **Step 1: 실패하는 테스트**
  - `'정면으로 맞으면 맞은 썰매가 앞으로 밀려난다'`: 멈춘 썰매 `{x:50,y:200}`, 쏘는 썰매 `{x:50,y:300,vx:0,vy:-100}` → 충돌 직후 맞은 썰매 `vy ≤ -80`, 쏜 썰매 `|vy| ≤ 15`
  - `'비스듬히 맞으면 양쪽으로 갈라진다'`: 맞은 썰매를 `x:54`에 두고 같은 샷 → 맞은 썰매 `vx > 0`, 쏜 썰매 `vx < 0`
  - `'겹친 채 시작해도 떼어 놓고 멈춘다'`: 두 썰매를 `START` 같은 자리에, 하나는 `vy: -50` → `simulate` 후 두 중심 거리 ≥ `2*SLED_RADIUS - 0.01`
  - `'모서리에 몰려도 숫자가 깨지지 않고 멈춘다'`: 왼쪽 아래 모서리 근처에 썰매 4개를 붙여 두고 다섯 번째를 그쪽으로 빠르게 → 결과에 NaN 없음, `isSettled` true
  - `'같은 입력이면 결과가 언제나 같다'`: 같은 배열로 `simulate` 두 번 → `toEqual`
  - `'simulate는 입력 배열을 바꾸지 않는다'`
- [ ] **Step 2:** `npx vitest run src/rules/__tests__/collision.test.js` → 실패
- [ ] **Step 3:** 구현. 같은 무게의 동그라미 충돌: 두 중심을 잇는 방향으로 겹친 만큼 반씩 밀어 떼고, 서로 다가오는 중일 때만 그 방향 속도 성분을 `SLED_BOUNCE`로 주고받는다. 중심이 완전히 같으면 방향을 `(0, 1)`로 정한다(0으로 나누기 방지). 썰매 쌍은 배열 순서대로 검사한다(결과가 매번 같도록).
- [ ] **Step 4:** `npm test` → 전부 통과
- [ ] **Step 5:** 커밋 `썰매끼리 충돌, 끝까지 계산(simulate)`

### Task 4: 경기 진행 (차례, 라운드, 3판 2승, 승부차기)

**Files:**
- Create: `src/rules/match.js`
- Test: `src/rules/__tests__/match.test.js`

**Interfaces:**
- Consumes: `launch`, `inTarget`, `distanceToCenter`, `SLEDS_PER_ROUND`, `SHOOTOUT_SLEDS`
- Produces:
  - 상태 모양:
    ```js
    {
      phase: 'aim' | 'moving' | 'roundOver' | 'matchOver',
      round: number,            // 1부터. 승부차기도 이어서 4, 5…
      shootout: boolean,
      wins: [number, number],
      first: 0 | 1,             // 이번 라운드 먼저 던진 사람
      current: 0 | 1,           // 지금 던질 사람
      left: [number, number],   // 이번 라운드 남은 썰매 수
      sleds: Sled[],
      thrown: number,           // 썰매 id를 만들 때 쓰는 번호
      history: Array<{ round: number, winner: 0 | 1 | null }>,
      winner: 0 | 1 | null,     // 경기 승자
    }
    ```
  - `createMatch(random = Math.random) -> State` — 첫 라운드 먼저 던질 사람 무작위, `left` `[3,3]`, phase `'aim'`
  - `throwSled(state, shot) -> State` — phase가 `'aim'`이 아니면 state를 그대로 돌려준다. 썰매를 추가하고 `left[current]`을 하나 줄이고 phase `'moving'`
  - `finishThrow(state, settledSleds) -> State` — 멈춘 썰매로 바꾼다. 남은 썰매가 있으면 상대 차례(상대가 다 썼으면 자기 차례), phase `'aim'`. 없으면 `roundWinner`로 결과를 `history`에 넣고 `wins` 갱신, 경기가 끝났으면 `'matchOver'`와 `winner`, 아니면 `'roundOver'`
  - `nextRound(state, random = Math.random) -> State` — 얼음판 비우기, `round + 1`, 먼저 던질 사람 = 전 라운드 진 사람(무승부면 무작위), 승부차기면 `left` `[1,1]`
  - `roundWinner(sleds) -> 0 | 1 | null` — 과녁 안 썰매 중 중심에 가장 가까운 썰매의 주인. 과녁 안에 없으면 `null`. 거리가 완전히 같으면 `null`

- [ ] **Step 1: 실패하는 테스트** (`random`은 `() => 0`(플레이어 0) / `() => 0.99`(플레이어 1)로 고정. 라운드 결과를 원하는 대로 만들려고 `finishThrow`에 직접 만든 썰매 배열을 넘긴다)
  - `'처음에는 한 사람이 3개씩, 무작위로 먼저'`
  - `'번갈아 던진다: A B A B A B'`: 6번 던지는 동안 `current` 순서 확인
  - `'움직이는 중에는 던질 수 없다'`: `'moving'`에서 `throwSled` → 같은 state
  - `'과녁 안 가장 가까운 썰매의 주인이 라운드를 이긴다'`, `'과녁 안에 아무것도 없으면 무승부'`, `'과녁 밖 썰매가 더 가까워 보여도 세지 않는다'`
  - `'2승하면 바로 경기 끝'`: 1, 2라운드 플레이어 1 승 → `matchOver`, `winner 1`, 3라운드 없음
  - `'진 사람이 다음 라운드에 먼저 던진다'`
  - `'무승부 다음 라운드는 무작위로 먼저'`
  - `'3라운드 뒤 1승 1패 1무면 승부차기, 썰매 1개씩'`
  - `'승부차기 승자가 경기를 이긴다'`, `'승부차기에서 둘 다 과녁 밖이면 또 승부차기'`
  - `'3라운드 뒤 승수가 많은 쪽이 이긴다 (1승 2무)'`
- [ ] **Step 2:** `npx vitest run src/rules/__tests__/match.test.js` → 실패
- [ ] **Step 3:** `match.js` 구현. 경기 종료 판단: 누가 2승이면 끝. 3라운드 이상 지났고 승수가 다르면 많은 쪽 승. 승수가 같으면 다음 라운드는 승부차기. 승부차기 라운드에서 누가 이기면 끝.
- [ ] **Step 4:** `npm test` → 전부 통과
- [ ] **Step 5:** 커밋 `경기 진행: 차례, 3판 2승, 승부차기`

### Task 5: 컴퓨터 상대

**Files:**
- Create: `src/rules/bot.js`
- Test: `src/rules/__tests__/bot.test.js`

**Interfaces:**
- Consumes: `simulate`, `launch`, `roundWinner`, `distanceToCenter`, `MAX_ANGLE`
- Produces: `chooseShot(state, random = Math.random) -> { angle: number, power: number }` — 컴퓨터는 `state.current`

- [ ] **Step 1: 실패하는 테스트** (`random = () => 0.5`이면 빗나감 0이 되도록 한다)
  - `'빈 얼음판에서는 과녁 안쪽 원에 넣는다'`: 고른 샷을 `simulate` → 컴퓨터 썰매 `distanceToCenter ≤ 8`
  - `'상대 썰매가 중앙에 있으면 쳐내서 라운드를 가져온다'`: 상대 썰매 `{x:50,y:70}` 하나 → `simulate` 후 `roundWinner === 컴퓨터`
  - `'고른 샷은 언제나 범위 안'`: `|angle| ≤ 25`, `0 ≤ power ≤ 1`
  - `'빗나감이 있다'`: `random = () => 0`과 `() => 1`의 결과가 다르다
- [ ] **Step 2:** `npx vitest run src/rules/__tests__/bot.test.js` → 실패
- [ ] **Step 3:** 구현. 각도 −25~25를 1° 간격, 힘 0.5~1을 0.02 간격으로 후보를 만들고, 각각 `simulate`해서 점수를 매긴다(내 썰매가 가장 가까우면 높은 점수, 가까울수록 더 높게. 상대가 가장 가까우면 낮게). 최고 후보에 빗나감을 더한다: 각도 `(random()-0.5)*4`°, 힘 `(random()-0.5)*0.06`. 이 크기가 "한 가지 실력"이다. 테스트가 1초 넘게 걸리면 힘 간격을 0.03으로 넓힌다.
- [ ] **Step 4:** `npm test` → 전부 통과
- [ ] **Step 5:** 커밋 `컴퓨터 상대: 샷 고르기`

### Task 6: 흔들리는 화살표·게이지와 마을 연결 코드

**Files:**
- Create: `src/ui/swing.js`, `src/net/village.js`, `src/net/nickname.js`
- Test: `src/ui/__tests__/swing.test.js`, `src/net/__tests__/village.test.js`

**Interfaces:**
- Produces:
  - `swingAngle(ms: number) -> number` — 1600ms마다 −25 → 25 → −25를 일정한 속도로 오간다(삼각파). `swingAngle(0) = -25`, `swingAngle(800) = 25`
  - `swingPower(ms: number) -> number` — 1200ms마다 0 → 1 → 0. `swingPower(600) = 1`
  - `timeForAngle(angle) -> ms`, `timeForPower(power) -> ms` — 컴퓨터 차례에 화살표가 그 값에서 멈추게 할 때 쓴다. `swingAngle(timeForAngle(a)) ≈ a`
  - `village.js`: 윷놀이의 `src/net/village.js`에서 `isInVillage`, `sendToVillage`, `exitToVillage`만 가져온다(`askOrientation`은 안 쓴다)
  - `myName(storage = globalThis.localStorage) -> string` — 마을 닉네임 `nick`, 없으면 `yut.name`, 둘 다 없으면 `'나'`
- [ ] **Step 1:** 테스트: 위 값들, 주기 반복(`swingAngle(1600) = swingAngle(0)`), `myName`이 저장소 순서대로 고르는지(가짜 저장소 객체로), `isInVillage`가 부모 창이 자기 자신이면 false
- [ ] **Step 2:** `npm test` → 실패
- [ ] **Step 3:** 구현
- [ ] **Step 4:** `npm test` → 전부 통과
- [ ] **Step 5:** 커밋 `조준 흔들림 계산, 마을 신호, 닉네임 읽기`

### Task 7: 얼음판 화면과 친구와 하기

**Files:**
- Create: `src/ui/drawSheet.js`, `src/ui/GameScreen.jsx`, `src/ui/useAnimationFrame.js`
- Modify: `src/App.jsx`, `src/App.css`

**Interfaces:**
- Consumes: `match.js` 전부, `step`, `isSettled`, `swingAngle`, `swingPower`, `SHEET`, `TARGET`
- Produces:
  - `drawSheet(ctx, { sleds, aim }, scale)` — `aim`은 `{ angle, power, stage: 'angle' | 'power' } | null`. 픽셀아트 얼음판, 옆·아래 벽, 과녁 3겹 원, 썰매(주인 색 동그라미 + 밝은 테두리), 조준 화살표, 힘 게이지
  - `<GameScreen mode="friend" | "computer" names={[string, string]} onEnd={(winner) => void} />`

- [ ] **Step 1:** `useAnimationFrame(callback(dtSeconds))` — 한 프레임에 넘기는 시간은 최대 0.1초로 자른다.
- [ ] **Step 2:** `drawSheet` 구현. 캔버스는 화면 높이에 맞춰 세로 비율(100:420)을 유지하고, 남는 가로는 마을 느낌 배경으로 채운다. `imageSmoothingEnabled = false`.
- [ ] **Step 3:** `GameScreen` 조작 흐름. 화면을 누를 때마다: `'angle'`(화살표 흔들림) → 탭하면 각도 고정 → `'power'`(게이지 흔들림) → 탭하면 `throwSled`. `'moving'` 동안은 매 프레임 쌓인 시간을 `DT` 단위로 나눠 `step`을 부르고, `isSettled`가 되면 `finishThrow`. `'moving'`일 때와 `'roundOver'`일 때 탭은 무시한다.
- [ ] **Step 4:** 화면 위쪽에 두 사람 이름·색, 라운드(승부차기면 "승부차기"), 승수, 남은 썰매 수. 지금 차례인 사람을 강조. `'roundOver'`에는 "○○ 라운드 승리!" 또는 "무승부"를 보여 주고 탭하면 `nextRound`.
- [ ] **Step 5:** `App.jsx`: 지금은 바로 `GameScreen mode="friend"`, 이름 `[myName(), '친구']`.
- [ ] **Step 6: 확인** — `npm run dev` 후 Playwright로 세로 폰(iPhone 13), PC 가로 창(1280×800) 화면을 찍어 얼음판 전체가 보이는지 본다. 직접 한 라운드를 던져서: 화살표와 게이지가 흔들리는지, 썰매가 미끄러지고 부딪히고 옆벽에 튕기고 위로 떨어지는지, 움직이는 중 탭이 무시되는지, 라운드 결과가 나오는지 확인한다. 개발자에게 화면을 보여 주고 손맛(흔들림 속도, 물리 숫자)을 같이 맞춘다. 숫자를 바꾸면 `sheet.js`와 `swing.js`에서 바꾸고 `npm test`로 다시 검사한다.
- [ ] **Step 7:** `npm test && npm run build` → 통과
- [ ] **Step 8:** 커밋 `얼음판 화면과 친구와 하기`

### Task 8: 시작 화면, 컴퓨터와 하기, 결과 화면, 마을로 돌아가기

**Files:**
- Create: `src/ui/StartScreen.jsx`, `src/ui/ResultScreen.jsx`
- Modify: `src/App.jsx`, `src/ui/GameScreen.jsx`

**Interfaces:**
- Consumes: `chooseShot`, `timeForAngle`, `timeForPower`, `isInVillage`, `exitToVillage`, `myName`
- Produces: 화면 흐름 `시작 → 게임 → 결과 → (다시 하기 → 게임 | 처음으로 → 시작)`

- [ ] **Step 1:** `StartScreen`: 제목 "얼음 썰매", 버튼 "친구와 하기", "컴퓨터와 하기". 마을 안이면(`isInVillage()`) "마을로 돌아가기" 버튼을 보이고 누르면 `exitToVillage()`. 두루마리·현판 스타일.
- [ ] **Step 2:** 컴퓨터 차례(`mode="computer"`이고 `current === 1`): `chooseShot`으로 샷을 고른 뒤, 화살표가 0.8~1.4초 흔들리다 고른 각도에서 멈추고, 게이지도 같은 방식으로 멈춘 다음 `throwSled`. 이때 사람의 탭은 무시한다. 이름은 `[myName(), '컴퓨터']`.
- [ ] **Step 3:** `ResultScreen`: "○○ 승리!", 라운드별 결과(`history`, 승부차기 표시), 버튼 "다시 하기", "처음으로".
- [ ] **Step 4: 확인** — 친구 모드와 컴퓨터 모드로 각각 한 판을 끝까지 해서 결과 화면까지 간다. 컴퓨터 차례에 탭해도 아무 일이 없는지 확인한다. (승부차기 규칙은 `match.test.js`가 검사하므로 화면에서 일부러 만들지 않아도 된다)
- [ ] **Step 5:** `npm test && npm run build` → 통과
- [ ] **Step 6:** 커밋 `시작·결과 화면, 컴퓨터와 하기, 마을로 돌아가기`

### Task 9: 배포와 마을 포탈 등록

**Files:**
- (코드 수정 없음. 필요하면 `README.md` 추가)

- [ ] **Step 1: 개발자가 할 일** — GitHub `ice-sled` 저장소의 Settings → General → 맨 아래 "Change visibility"에서 **공개(Public)**로 바꾼다(팀 공간이 무료 요금제면 비공개 저장소는 Pages를 못 쓴다). Settings → Pages → Source를 **GitHub Actions**로 고른다.
- [ ] **Step 2:** main에 올라간 최신 커밋으로 배포 작업이 성공했는지 `gh api repos/Snowy-NewYear/ice-sled/actions/runs?per_page=1`로 확인 → `conclusion: success`
- [ ] **Step 3:** `https://snowy-newyear.github.io/ice-sled/`를 Playwright로 열어 시작 화면이 보이는지 확인
- [ ] **Step 4:** 마을 포탈 등록 — 맵 담당에게 알리고, `snow-village`의 `minigames/games.js`에 썰매 게임 주소 한 줄을 넣는다(포탈 키 이름은 맵 담당과 정한다). 맵 저장소는 이 계획 밖이므로 개발자가 맵 담당과 진행하고, 필요하면 그때 맵 저장소를 연결해서 돕는다.
- [ ] **Step 5:** 마을에서 포탈로 들어가서 게임이 열리고, "마을로 돌아가기"로 돌아오는지 확인
