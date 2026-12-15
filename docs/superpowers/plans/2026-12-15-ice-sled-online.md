# 얼음 썰매 온라인 1대1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** "친구와 하기"를 각자 자기 폰으로 방 코드로 만나 1대1로 대결하는 온라인 게임으로 바꾼다.

**Architecture:** 썰매 저장소 안에 `server/`(Node + Socket.IO)를 새로 만든다. 서버는 `src/rules/`의 같은 규칙 코드로 썰매가 멈출 자리를 정하고, 두 폰은 받은 샷을 움직여 보여 준 뒤 서버가 정한 자리로 맞춘다. 화면은 `src/net/`의 접속 훅과 새 온라인 화면 두 개로 서버와 이야기한다.

**Tech Stack:** Node 24, Socket.IO 4.8 (`socket.io`, `socket.io-client`), React 19, Vite, Vitest

**Spec:** `docs/superpowers/specs/2026-12-15-ice-sled-online-design.md`

## Global Constraints

- 한 방에 딱 2명. 두 번째 사람이 들어오면 바로 시작한다 (시작 버튼 없음)
- 방 코드: 4글자, 글자 목록 `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`. 앞뒤 빈칸을 지우고 대문자로 바꿔서 찾는다
- 한 동작(각도 고정, 힘 고정)마다 15초 (`turnMs = 15000`). 남은 시간 5초 이하면 빨간 글씨
- 대신 던지기(시간 초과·끊김·나가기)는 약하게: 빈 얼음판에서 과녁 안 비율 10% 안팎. "컴퓨터와 하기" 실력(`BOT_MISS`)은 바꾸지 않는다
- 힘 단계 시간 초과: 고정한 각도는 그대로, 힘만 컴퓨터가 정한다
- 라운드가 끝나면 3초(`roundPauseMs = 3000`) 보여 준 뒤 서버가 다음 라운드를 시작한다. 경기 끝도 3초 뒤 결과 화면
- 둘 다 접속이 없으면 1분(`emptyGraceMs = 60000`) 기다린 뒤 게임을 없앤다. 둘 다 [나가기]면 바로 없앤다
- 페이지를 닫았다/새로 고쳤다 다시 열면 하던 게임으로 돌아가지 않는다 (그 자리는 끝까지 컴퓨터)
- 두 폰 모두 "나"가 빨강(`COLORS[0]`), 상대가 파랑. 썰매에는 각자 마을에서 고른 동물
- 서버 기본 포트 3002 (윷놀이 서버 3001과 겹치지 않게). 화면의 서버 주소는 `VITE_SERVER_URL`, 없으면 `http://localhost:3002`
- 문구 (그대로): `서버에 연결하는 중…`, `서버를 깨우는 중… (30초쯤 걸릴 수 있어요)`, `친구에게 이 코드를 알려 주세요`, `친구를 기다리는 중…`, `없는 방 코드예요`, `이미 두 명이 들어간 방이에요`, `시간 초과! 컴퓨터가 대신 던져요`, `{이름}가 조준 중…`
- 로그인·승률 기록·빠른 대전·한 판 더는 만들지 않는다
- 모든 코드에 한국어 주석. `src/rules/`는 `src/ui/`, `server/`를 import하지 않는다

## Review Focus

- 방 코드를 소문자나 앞뒤 빈칸을 섞어 넣어도 들어가진다 → Task 2 테스트
- 시간 초과로 컴퓨터가 이미 던진 뒤 늦게 도착한 힘 메시지, 차례가 아닌 사람의 메시지, 같은 메시지 두 번 → 무시된다 → Task 3 테스트
- 썰매가 움직이는 중에 다음 차례 사람이 끊기면, 멈춘 뒤 그 차례를 컴퓨터가 바로(1초 뒤) 던진다 → Task 3 테스트
- 각도·힘에 숫자가 아닌 값이 오면 무시, 범위 밖이면 범위 안으로 자른다 → Task 3 테스트
- 같은 컴퓨터의 두 탭으로 시험할 때 둘이 다른 사람으로 보인다 (playerId는 탭마다 다른 `sessionStorage`) → Task 5 테스트

---

### Task 1: 규칙 — 썰매가 멈출 때까지 걸리는 시간, 약한 대신 던지기

**Files:**
- Modify: `src/rules/physics.js`, `src/rules/bot.js`
- Test: `src/rules/__tests__/physics.test.js`, `src/rules/__tests__/bot.test.js`

**Interfaces:**
- Produces:
  - `simulateTimed(sleds, maxSeconds = 30) → { sleds, seconds }` (physics.js). `sleds`는 `simulate`와 같은 결과, `seconds` = 걸린 걸음 수 × `DT`. `simulate`는 이것을 불러 `.sleds`만 돌려주게 바꾼다
  - `BOT_MISS = { angle: 20, power: 0.3 }` (지금 `ANGLE_MISS`, `POWER_MISS` 값을 묶은 것)
  - `STAND_IN_MISS = { angle, power }` — 10% 안팎이 되게 Step 3에서 숫자를 맞춘다
  - `chooseShot(state, random = Math.random, miss = BOT_MISS) → { angle, power }`
  - `choosePower(state, angle, random = Math.random, miss = STAND_IN_MISS) → number` — 각도를 고정한 채 힘만 찾는다 (`search`를 각도 하나로 부른다), 빗나감은 `miss.power`만

- [ ] **Step 1: 실패하는 테스트 쓰기**
  - physics: `simulateTimed`의 `sleds`가 같은 입력의 `simulate`와 같다(`toEqual`). 힘 0.8로 곧게 던진 썰매의 `seconds > 0`이고 `Math.abs(seconds / DT - Math.round(seconds / DT)) < 1e-9`. 이미 멈춘 썰매만 있으면 `seconds === 0`
  - bot: 시드 있는 무작위(테스트 파일 안의 `mulberry32(seed)`)로 빈 얼음판(`botTurn()`)에서 `chooseShot(state, rnd, STAND_IN_MISS)`를 200번 던져 `inTarget` 비율이 `0.05 ~ 0.15` (`chooseShot`이 느리면 테스트 시간 제한을 60초로 늘린다)
  - bot: 같은 방법으로 `BOT_MISS` 비율이 `STAND_IN_MISS` 비율보다 크다
  - bot: `choosePower(botTurn(), 12, NO_MISS)`로 던진 썰매(각도 12)가 과녁 안. 반환값은 0~1
- [ ] **Step 2: `npm test` → 새 테스트 FAIL 확인**
- [ ] **Step 3: 구현.** `STAND_IN_MISS`는 각도 빗나감을 키워 가며 테스트가 통과하는 값으로 정하고, 정한 값과 측정한 비율을 주석에 남긴다
- [ ] **Step 4: `npm test` → 전부 PASS** (기존 bot 테스트 포함)
- [ ] **Step 5: 커밋** `git commit -m "규칙: 멈출 때까지 시간 계산, 약한 대신 던지기"`

### Task 2: 서버 — 2인 방

**Files:**
- Create: `server/rooms.js`
- Test: `server/__tests__/rooms.test.js`
- Modify: `package.json` (dependencies에 `"socket.io": "4.8"`, `"socket.io-client": "4.8"`, scripts에 `"server": "node server/index.js"`)

**Interfaces:**
- Produces: `createRooms({ random = Math.random }) → rooms`
  - `rooms.create(player) → code` (player = `{ playerId, name, animal }`)
  - `rooms.join(code, player) → { ok: true, code, players: [host, guest] } | { ok: false, error: 'notFound' | 'full' }`
  - `rooms.leave(playerId) → code | null` — 시작 전 방에서 방장이 나가면 방을 없앤다
  - `rooms.codeOf(playerId) → code | null` — 시작 전 방만
  - `rooms.end(code)` — 시작한 방을 없앤다 (게임이 끝났을 때)
  - `CODE_LETTERS` export

- [ ] **Step 1: 테스트 쓰기:** 코드가 4글자이고 모두 `CODE_LETTERS` 안 / `join(' k7qp ')`처럼 소문자·빈칸이어도 들어간다 / 두 번째가 들어오면 `players.length === 2`이고 그 방은 시작된 방 / 시작된 방에 세 번째 → `'full'` / 없는 코드, 숫자·`undefined` 코드 → `'notFound'` / 방장이 `leave` → 그 코드로 `join` 하면 `'notFound'` / `end(code)` 뒤 `'notFound'` / 이미 있는 코드는 다시 안 만든다 (같은 값만 내는 `random`을 넘겼다 바꿔서 확인)
- [ ] **Step 2: FAIL 확인** `npm test -- server/__tests__/rooms.test.js`
- [ ] **Step 3: 구현** (윷놀이 `server/rooms.js`의 `newCode`, `find` 방식을 2인용으로 줄여서), `npm install`
- [ ] **Step 4: PASS 확인**
- [ ] **Step 5: 커밋** `git commit -m "서버: 2인 방 코드"`

### Task 3: 서버 — 게임 한 판 (차례, 15초, 대신 던지기, 끊김)

**Files:**
- Create: `server/game.js`
- Test: `server/__tests__/game.test.js` (Vitest 가짜 시계 `vi.useFakeTimers()`)

**Interfaces:**
- Consumes: `createMatch, throwSled, finishThrow, nextRound` (match.js), `simulateTimed, launch` (Task 1), `chooseShot, choosePower, STAND_IN_MISS` (Task 1)
- Produces: `createGame({ players, random, turnMs = 15000, botDelayMs = 1000, roundPauseMs = 3000, settlePadMs = 300, emptyGraceMs = 60000, onUpdate, onEnd }) → game`
  - `players`: `[{ playerId, name, animal }]` (순서 = 자리 번호 0, 1)
  - `game.start()`, `game.angle(playerId, angle)`, `game.power(playerId, power)`, `game.setConnected(playerId, bool)`, `game.leave(playerId)`, `game.seatOf(playerId) → 0 | 1 | -1`(나간 사람은 -1), `game.view()`, `game.stop()`
  - `onUpdate(view)`: 무언가 바뀔 때마다. `onEnd({ winner: 0 | 1 | null, history })`
  - `view()` 모양:
    ```
    { match,            // 규칙 상태 (match.js 모양 그대로)
      seats: [{ name, animal, status: 'playing' | 'away' | 'left' }],
      stage: 'angle' | 'power' | null,   // 지금 차례 사람의 조준 단계
      lockedAngle: number | null,
      turnMsLeft: number | null,         // 사람이 직접 두는 중일 때만
      standIn: boolean,                  // 지금 차례를 컴퓨터가 대신 두는지
      lastThrow: null | { seq, owner, id, shot, before, after, ms, standIn } }
    // before: 던지기 전 썰매들, after: 멈춘 뒤 썰매들(simulateTimed 결과), ms: 움직이는 시간
    ```
- 흐름: 던지면 `throwSled` → `simulateTimed`로 `after`, `ms` 계산 → 바로 `onUpdate` → `ms + settlePadMs` 뒤 `finishThrow(match, after)` → 라운드 끝이면 `roundPauseMs` 뒤 `nextRound`, 경기 끝이면 `roundPauseMs` 뒤 `onEnd`. 새 조준이 시작될 때 `stage = 'angle'`, 15초 예약. 각도를 받으면 `stage = 'power'`, 새로 15초
- 대신 던지기: 시간 초과면 그 동작 즉시(각도 단계 → `chooseShot(match, random, STAND_IN_MISS)`, 힘 단계 → `{ angle: lockedAngle, power: choosePower(...) }`). 차례 사람이 `away`/`left`면 `botDelayMs` 뒤 같은 방법

- [ ] **Step 1: 테스트 쓰기** (`random`은 고정값 함수, `players` 두 명)
  - 시작하면 `view().stage === 'angle'`, `turnMsLeft === 15000`, 차례가 아닌 사람의 `angle` → 무시(`stage` 그대로)
  - 차례 사람이 `angle(12)` → `stage === 'power'`, `lockedAngle === 12`, `turnMsLeft === 15000`; `power(0.8)` → `lastThrow.shot` = `{ angle: 12, power: 0.8 }`, `lastThrow.after`가 `simulateTimed` 결과와 같다, `match.phase === 'moving'`
  - 15초 지나면 컴퓨터가 던진다: `lastThrow.standIn === true`. 각도를 고정한 뒤 시간 초과면 `lastThrow.shot.angle === 12`
  - 시간 초과로 던진 뒤 늦게 온 `power(0.9)` → 무시 (`lastThrow.seq` 그대로). `power` 두 번 → 한 번만 던짐
  - `angle('abc')`, `power(NaN)` → 무시. `angle(99)` → `lockedAngle === 40` (MAX_ANGLE로 자름), `power(5)` → 1
  - 움직이는 시간 `ms + 300` 뒤 상대 차례 `stage === 'angle'`
  - 썰매가 움직이는 중에 다음 차례 사람이 `setConnected(false)` → 멈춘 뒤 1초 뒤 `standIn` 던지기
  - 라운드 끝(마지막 썰매 멈춤) → `match.phase === 'roundOver'`, 3초 뒤 `phase === 'aim'`, `round === 2`
  - 경기 끝 → 3초 뒤 `onEnd`가 한 번, `winner`가 `match.winner`
  - 한 사람 `leave` → `seatOf === -1`, 그 차례는 1초 뒤 컴퓨터. 둘 다 `leave` → 바로 `onEnd({ winner: null })`
  - 둘 다 `setConnected(false)` → 60초 뒤 `onEnd({ winner: null })`; 그 전에 한 명 돌아오면 끝나지 않는다
  - `stop()` 뒤에는 아무 예약도 돌지 않는다 (`vi.getTimerCount() === 0`)
- [ ] **Step 2: FAIL 확인** `npm test -- server/__tests__/game.test.js`
- [ ] **Step 3: 구현.** 예약은 한 번에 하나만 (`clearTimeout` 후 새로). 윷놀이 `server/match.js`의 `schedule`/`afterChange`/`finish` 나눔을 따른다
- [ ] **Step 4: PASS 확인**
- [ ] **Step 5: 커밋** `git commit -m "서버: 썰매 한 판 진행 (15초, 대신 던지기, 끊김)"`

### Task 4: 서버 — 소켓 연결과 서버 시작

**Files:**
- Create: `server/hub.js`, `server/index.js`
- Test: `server/__tests__/hub.test.js` (진짜 서버를 포트 0으로 켜고 `socket.io-client`로 두 사람 접속, 짧은 `timing`)

**Interfaces:**
- Consumes: `createRooms` (Task 2), `createGame` (Task 3), `ANIMALS` (`src/net/character.js`)
- Produces: `createServer({ port = 3002, allowedOrigin = '*', timing = {} }) → Promise<{ port, close() }>` (index.js, 윷놀이와 같은 모양). 직접 실행하면 `PORT`, `ALLOWED_ORIGIN` 환경변수로 켜고, 주소로 들어오면 `썰매 서버가 켜져 있습니다`
- 메시지 (화면 → 서버):
  - `hello { playerId, name, animal, resume }` — `name`은 앞뒤 빈칸 지우고 1~8글자가 아니면 `'친구'`, `animal`이 `ANIMALS`에 없으면 `'rabbit'`
  - `room:create`, `room:join { code }`, `room:leave`, `game:angle { angle }`, `game:power { power }`, `game:leave`
- 메시지 (서버 → 화면):
  - `where { place: 'entrance' | 'room' | 'game' }`
  - `room { code }`, `room:error { error: 'notFound' | 'full' }`
  - `game { ...view, mySeat }`
  - `game:over { winner, history, names }` (`winner`, `history`는 자리 번호 기준)
- 규칙: 들어가 있지 않은 사람만 방을 만들거나 들어간다. 게임 중 끊기면 `setConnected(false)`; 같은 `playerId`가 `resume: true`로 다시 오면 `setConnected(true)` 후 `where game`; `resume: false`로 오면 그 게임은 `leave`하고 `where entrance`. 방에서 끊기면 방을 나간다. 메시지 처리 오류가 나도 서버가 멈추지 않게 감싼다 (윷놀이 `safe`)

- [ ] **Step 1: 테스트 쓰기:** A가 `room:create` → `room.code` 4글자 / B가 소문자 코드로 `room:join` → 둘 다 `where game`과 `game`(A, B의 `mySeat`가 0·1로 서로 다름) / C가 같은 코드 → `room:error full` / 없는 코드 → `notFound` / 차례 사람이 `game:angle`, `game:power` → 둘 다 `lastThrow.seq === 1` 받음 / A 끊고 같은 `playerId`로 `resume: true` 다시 접속 → `where game` / `resume: false`로 다시 접속 → `where entrance`, B가 받은 `seats[A].status === 'left'` / 방장이 방에서 끊기면 그 코드로 `join` → `notFound` / 경기 끝 → 둘 다 `game:over` 후 `where entrance`
- [ ] **Step 2: FAIL 확인**
- [ ] **Step 3: 구현**
- [ ] **Step 4: PASS 확인, 그리고 `npm run server` → `http://localhost:3002`에 `썰매 서버가 켜져 있습니다`**
- [ ] **Step 5: 커밋** `git commit -m "서버: 소켓 연결과 서버 시작"`

### Task 5: 화면 — 서버 접속 훅과 "내 쪽에서 보기"

**Files:**
- Create: `src/net/server.js`, `src/net/useServer.js`, `src/net/perspective.js`
- Test: `src/net/__tests__/server.test.js`, `src/net/__tests__/perspective.test.js`

**Interfaces:**
- Produces:
  - `SERVER_URL` (server.js) = `import.meta.env.VITE_SERVER_URL || 'http://localhost:3002'`
  - `myPlayerId(storage = globalThis.sessionStorage) → string` — 키 `'sled.playerId'`, 없으면 `crypto.randomUUID()`로 만들어 저장. 저장소를 못 쓰면 매번 새 값
  - `useServer({ name, animal }) → { status: 'connecting' | 'waking' | 'online', place, room, roomError, game, gameOver, send(event, data) }` — 컴포넌트가 화면에 있는 동안만 접속. 3초 안에 연결이 안 되면 `'waking'`. 다시 연결될 때 이 페이지에서 게임 중이었으면 `resume: true`
  - `mySide(view, mySeat) → view` (perspective.js): `mySeat === 1`이면 자리 0·1을 맞바꾼 새 view — `match.wins`, `match.left`, `match.current`, `match.first`, `match.winner`, `match.history[].winner`, `match.sleds[].owner`, `seats`, `lastThrow.owner`, `lastThrow.before/after[].owner`. `mySeat === 0`이면 그대로
  - `swapSeat(p) → p` (null은 null)

- [ ] **Step 1: 테스트 쓰기:** `myPlayerId`에 가짜 저장소 → 두 번 부르면 같은 값, 다른 저장소면 다른 값, `getItem`이 오류를 던져도 문자열 / `mySide(view, 0)`은 같은 값 / `mySide(view, 1)`이 위 항목을 모두 바꾸고 `winner: null`은 null 그대로, 원래 view는 바뀌지 않음 / `mySide(mySide(view, 1), 1)`은 원래와 같다
- [ ] **Step 2: FAIL 확인**
- [ ] **Step 3: 구현** (`useServer`는 윷놀이 `src/net/useServer.js`를 참고해 줄인다. 로그인·이어하기 묻기 없음)
- [ ] **Step 4: PASS 확인**
- [ ] **Step 5: 커밋** `git commit -m "화면: 서버 접속 훅, 내 쪽에서 보기"`

### Task 6: 화면 — 친구와 하기 화면, 온라인 게임 화면, 흐름 연결

**Files:**
- Create: `src/ui/OnlineScreen.jsx` (친구와 하기 화면 + 기다리는 화면 + 게임·결과로 넘기기), `src/ui/OnlineGameScreen.jsx`
- Modify: `src/App.jsx`, `src/ui/GameScreen.jsx` (`ScoreBoard`, `RoundBanner`를 export만), `src/ui/ResultScreen.jsx`, `src/App.css`

**Interfaces:**
- Consumes: `useServer`, `mySide`, `myPlayerId` (Task 5), `step`, `isSettled`, `launch` (physics.js), `swingAngle`, `swingPower` (swing.js), `guidePower`, `drawSheet`
- 정한 것:
  - App: `screen`은 `'start' | 'online' | 'computer' | 'result'`. 시작 화면 [친구와 하기] → `'online'`. 한 폰 번갈아 하기로 가는 길은 없앤다. "컴퓨터와 하기"와 그 결과 화면([다시 하기] 포함)은 지금 그대로
  - `ResultScreen`: `onAgain`이 없으면 [다시 하기]를 숨긴다. 온라인 결과는 `game:over`를 `mySide`로 바꿔서 넘긴다 (이름 `[내 이름, 상대 이름]`)
  - OnlineScreen: `status`가 `'connecting'`/`'waking'`이면 Global Constraints 문구. `place === 'entrance'`: [방 만들기], 코드 칸(4글자, 입력하면 대문자로 보임) + [들어가기], [뒤로]. `roomError` → `notFound`/`full` 문구. `place === 'room'`: 방 코드 크게, 두 안내 문구, [취소](`room:leave`). `place === 'game'`: OnlineGameScreen. `gameOver` → ResultScreen([처음으로]만)
  - OnlineGameScreen: `mySide(game, game.mySeat)`를 그린다 (그래서 나는 늘 자리 0 = 빨강). 이름 `[seats[0].name, seats[1].name]`, 동물 `[seats[0].animal, seats[1].animal]`
    - 내 차례(`match.current === 0 && !standIn`): 화살표 탭 → 로컬로 각도 고정, `send('game:angle', { angle })`; 게이지 탭 → `send('game:power', { power })`, 서버의 `lastThrow`를 기다린다. 서버의 `stage`가 `'power'`인데 화면이 `'angle'`이면 `lockedAngle`로 맞춘다
    - 상대 차례: 안내 `{이름}가 조준 중…`
    - 위쪽에 남은 시간(초, 올림). `turnMsLeft`를 받은 때부터 화면에서 줄여 보이고 5초 이하면 빨강
    - `lastThrow.seq`가 새로우면: `before` + `launch(owner, shot, id)`부터 `step`으로 움직여 보여 주고, `isSettled`가 되면 썰매를 `after`로 맞춘다. `standIn`이면 안내 `시간 초과! 컴퓨터가 대신 던져요`
    - `match.phase === 'roundOver'`면 `RoundBanner` (탭해도 아무 일 없음)
    - [나가기] 버튼: `window.confirm('게임에서 나갈까요? 남은 경기는 컴퓨터가 이어서 해요')` → `send('game:leave')`, 시작 화면으로

- [ ] **Step 1: `npm test`, `npm run build` 통과 확인** (화면 코드는 자동 테스트 대신 아래 Step 3에서 직접 확인)
- [ ] **Step 2: 구현**
- [ ] **Step 3: 직접 확인** — `npm run server`와 `npm run dev`를 켜고 브라우저 탭 두 개로: 방 만들기 → 다른 탭에서 소문자 코드로 들어가기 → 두 탭 모두 게임 시작, 두 탭 모두 내 썰매가 빨강 / 한 쪽이 던지면 두 탭에서 같은 자리에 멈춤 / 15초 기다리면 대신 던지기 문구 / 라운드 끝 3초 뒤 다음 라운드 / 경기 끝 → 결과 화면에 [처음으로]만 / 세 번째 탭은 `이미 두 명이 들어간 방이에요` / 없는 코드 → `없는 방 코드예요` / 한 탭 [나가기] → 남은 탭은 계속 / 서버를 끄고 [친구와 하기] → 3초 뒤 `서버를 깨우는 중…` / "컴퓨터와 하기"는 전과 같고 결과에 [다시 하기]가 있음. 확인한 모습을 스크린샷으로 남긴다
- [ ] **Step 4: 커밋** `git commit -m "화면: 방 코드로 만나는 온라인 1대1"`

### Task 7: 배포 준비와 안내 문서

**Files:**
- Modify: `.github/workflows/deploy.yml` (build 단계에 `env: VITE_SERVER_URL: ${{ vars.VITE_SERVER_URL }}`), `CLAUDE.md` (2단계 진행 상황, 서버 실행 방법, 설계·계획 문서 링크), `C:\Users\yeonj\HNT_Project\.claude\launch.json` (`ice-sled-server`: `npm --prefix C:\Users\yeonj\ice-sled run server`, 포트 3002)
- Create: `docs/setup-server.md`

**Interfaces:**
- `docs/setup-server.md` 내용 (사용자가 직접 누르는 순서, 쉬운 말로):
  1. Render → New → Web Service → GitHub `Snowy-NewYear/ice-sled` 선택
  2. Build Command `npm install`, Start Command `npm run server`, 무료(Free) 선택
  3. Environment에 `ALLOWED_ORIGIN` = `https://snowy-newyear.github.io`
  4. 만들어진 주소(`https://….onrender.com`)를 복사 → GitHub 저장소 Settings → Secrets and variables → Actions → Variables → `VITE_SERVER_URL`에 붙여 넣기
  5. GitHub Actions에서 배포를 다시 실행 → 플레이 링크에서 친구와 하기 확인
  - 무료 서버는 15분 쉬면 잠들고, 깨는 데 30초쯤 걸린다는 설명

- [ ] **Step 1: 위 파일들 수정·작성**
- [ ] **Step 2: `npm test`, `npm run build` 통과 확인**
- [ ] **Step 3: 커밋** `git commit -m "배포 준비: 서버 주소 설정, Render 안내 문서"` (launch.json은 HNT_Project 쪽이라 썰매 커밋에 넣지 않는다)
