// 자동 테스트가 제대로 도는지 확인하는 가장 작은 검사
import { test, expect } from 'vitest'

test('테스트가 돈다', () => expect(1 + 1).toBe(2))
