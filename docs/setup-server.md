# 온라인 서버(Render) 올리기 안내

"친구와 하기"를 각자 자기 폰으로 하려면 썰매 서버를 인터넷에 한 번 올려 주어야 합니다.
무료이고, 순서대로 하면 됩니다.

서버를 올리기 전에도 "컴퓨터와 하기"는 그대로 됩니다.

> **꼭 먼저 할 것: 이 작업(온라인 1대1)을 main에 합치기(merge) 전에**
> 아래 1~5번(Render 서버 만들기 + GitHub 변수 `VITE_SERVER_URL` 넣기)을 먼저 끝내 주세요.
> 순서가 바뀌면 플레이 링크의 **친구와 하기**가 서버를 못 찾아서
> `서버를 깨우는 중…`에서 멈춘 채로 있습니다. (합친 뒤에 설정했다면 6번처럼 배포를 다시 실행하면 됩니다.)

---

## 1. Render에서 서버 만들기

1. https://render.com 에 GitHub 계정으로 가입·로그인합니다.
2. **New** → **Web Service**를 누릅니다.
3. GitHub 저장소 목록에서 `Snowy-NewYear/ice-sled`를 고릅니다.
4. 아래처럼 채웁니다.
   - Build Command: `npm install`
   - Start Command: `npm run server`
   - Instance Type(요금): **Free** (무료)

## 2. 허락할 화면 주소 넣기

같은 화면 아래 **Environment Variables**(또는 서버 만든 뒤 **Environment**)에서 **Add Environment Variable**:

- `ALLOWED_ORIGIN` = `https://snowy-newyear.github.io`

(플레이 링크에서 온 접속만 받겠다는 뜻입니다. 끝에 `/`는 붙이지 않습니다.)

**Create Web Service**를 누르면 서버가 만들어집니다. 처음에는 몇 분 걸립니다.

## 3. 서버 주소 복사하기

서버 페이지 왼쪽 위에 `https://ice-sled-xxxx.onrender.com` 모양의 주소가 보입니다. (`xxxx` 자리는 사람마다 다릅니다) 이 주소를 복사해 둡니다.

## 4. 서버가 켜졌는지 확인하기

1. 복사한 주소를 브라우저 새 탭에 붙여 넣고 엽니다.
2. 화면에 `썰매 서버가 켜져 있습니다`라고 나오면 성공입니다.
3. 처음 열 때는 서버가 깨어나느라 30초쯤 걸릴 수 있습니다. 조금 기다려 보세요.

## 5. GitHub에 서버 주소 넣기

GitHub 저장소 → **Settings → Secrets and variables → Actions → Variables** → **New repository variable**

- Name: `VITE_SERVER_URL`
- Value: 3번에서 복사한 주소 (예: `https://ice-sled-xxxx.onrender.com`)

## 6. 다시 배포하고 확인하기

1. GitHub 저장소 → **Actions** → **Deploy to GitHub Pages** → **Run workflow**를 눌러 배포를 다시 실행합니다.
2. 초록 체크가 뜨면 플레이 링크를 엽니다.
3. **친구와 하기**로 방을 만들고, 다른 폰(또는 다른 탭)에서 방 코드로 들어가 봅니다.

---

## 알아 두면 좋은 것

- 무료 서버는 15분 동안 아무도 안 쓰면 잠듭니다. 잠든 뒤 첫 접속은 깨우는 데 30초쯤 걸리고,
  그동안 화면에 `서버를 깨우는 중… (30초쯤 걸릴 수 있어요)`가 보입니다. 깨어나면 평소처럼 됩니다.
- `ALLOWED_ORIGIN`이 틀리면 화면이 서버에 연결되지 못합니다. 2번에서 넣은 주소(`https://snowy-newyear.github.io`, 끝에 `/` 없이)를 다시 확인하세요.

## 내 컴퓨터에서 시험할 때

- 서버: `npm run server` (http://localhost:3002)
- 화면: `npm run dev` (서버 주소를 따로 안 넣으면 `http://localhost:3002`로 접속합니다)
