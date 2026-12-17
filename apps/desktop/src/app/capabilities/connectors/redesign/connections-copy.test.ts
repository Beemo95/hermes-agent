import { expect, it } from 'vitest'

import { connectionsCopy } from './connections-copy'

function shape(value: unknown): unknown {
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, shape(entry)]))
  }

  return typeof value
}

it('keeps the Korean Connections copy structurally complete, including new categories and providers', () => {
  const korean = connectionsCopy('ko')

  expect(shape(korean)).toEqual(shape(connectionsCopy('en')))
  expect(korean.provider.descriptions.chatgpt).toContain('요금제')
  expect(korean.provider.account('ChatGPT')).toBe('ChatGPT 계정')
  expect(korean.categories.google.name).toBe('Google')
  expect(korean.categories['model-providers'].name).toBe('모델 제공업체')
  expect(korean.subgroups['ai-subscriptions']).toBe('AI 구독')
  expect(korean.sheet.availableToAgents).toBe('이 에이전트에서 사용 가능')
  expect(korean.sheet.availableSubtitle).toContain('다른 에이전트의 접근 권한은 그대로')
  expect(korean.disconnect.accounts('업무')).toContain('업무')
  expect(korean.disconnect.keeps('Slack')).toMatch(/삭제되지.*Slack.*보안 설정/)
})
