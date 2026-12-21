// 얼음판의 크기와 게임에서 쓰는 숫자들
// 단위는 "칸"이다 (화면 픽셀이 아니다). 화면은 이 숫자를 화면 크기에 맞게 늘려서 그린다.
// y는 아래로 갈수록 커진다 (캔버스와 같다). 그래서 위로 가는 썰매는 vy가 음수다.
// 이 파일은 화면을 모른다. 2단계에서 서버도 같은 숫자를 쓴다.

// 얼음판 크기: 세로로 긴 판
export const SHEET = { width: 100, height: 420 }

// 과녁: 중심 위치와 원 반지름 (바깥 → 안). 바깥 원 안에 들어와야 "과녁 안"이다
// 바깥 원 반지름 = 얼음판 너비의 절반(50): 얼음 길목 양쪽 벽에 꼭 맞는다
// PC에서 위쪽 점수판이 과녁 위쪽을 가려서 70 → 90칸으로 조금 내렸다 (수정 요청 2026-12-21)
export const TARGET = { x: 50, y: 90, rings: [50, 33, 16] }

// 떨어지는 줄: 썰매 가운데가 이 줄(칸)보다 위로 넘어가면 얼음 끝에서 떨어져 빠진다.
// 과녁 바깥 원의 위쪽 끝(90 - 50 = 40칸). 과녁을 지나친 썰매는 예전처럼 떨어진다 (난이도 그대로, 사용자 결정 2026-12-21)
// 그림 속 얼음은 20칸까지 있어서, 그 사이(20~40칸)는 얼음판에 어둡게 칠하고 점선을 그어 "여기부터 떨어져요"를 보여 준다
// 폰과 PC, 서버가 모두 같은 줄을 쓴다. (예전에는 판 맨 위 -8칸이라 그림 속 얼음 끝과 달라서,
// 담장 위에 반쯤 작아진 썰매가 남거나 안 보이는 썰매가 판에 남는 문제가 있었다)
export const FALL_LINE = TARGET.y - TARGET.rings[0]

// 썰매가 출발하는 자리
export const START = { x: 50, y: 390 }

// 썰매 반지름: 부딪힘 계산에서 썰매는 동그라미로 본다
// (캐릭터가 잘 보이게 5 → 8로 키웠다. 그림 크기도 이 숫자를 따라간다)
export const SLED_RADIUS = 8

// 마찰: 1초마다 줄어드는 속도 (칸/초²)
export const FRICTION = 30

// 힘을 가장 세게(1) 줬을 때의 속도 (칸/초). 곧게 최대로 던지면 위쪽 끝을 넘어 떨어진다
export const MAX_SPEED = 170

// 벽에 튕길 때 남는 속도 비율 (0.7 = 70%만 남는다)
export const WALL_BOUNCE = 0.7

// 썰매끼리 부딪힐 때 얼마나 튕기는지 (1이면 완전히 튕기고, 0이면 붙는다)
export const SLED_BOUNCE = 0.9

// 이보다 느리면 멈춘 것으로 본다 (칸/초)
export const STOP_SPEED = 0.5

// 조준 각도 범위: -40° ~ 40° (0 = 똑바로 위). "부채꼴이 좁다"는 피드백으로 25° → 40°
export const MAX_ANGLE = 40

// 물리 계산 한 걸음의 시간(초). 항상 이 값으로 계산해서 같은 샷은 언제나 같은 결과가 나온다
export const DT = 1 / 120

// 라운드마다 한 사람이 던지는 썰매 수 / 승부차기 썰매 수
export const SLEDS_PER_ROUND = 3
export const SHOOTOUT_SLEDS = 1

// 썰매 가운데 점에서 과녁 중심까지의 거리
export function distanceToCenter(sled) {
  return Math.hypot(sled.x - TARGET.x, sled.y - TARGET.y)
}

// 썰매 가운데 점이 과녁 바깥 원 안에 있는지
export function inTarget(sled) {
  return distanceToCenter(sled) <= TARGET.rings[0]
}
