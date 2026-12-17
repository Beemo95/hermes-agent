import { flattenMessageKeys, isRecord } from '@hermes/shared/i18n'
import { afterEach, describe, expect, it } from 'vitest'

import { agentOverviewCopy } from '@/app/agent-settings/overview-copy'
import { settingsHomeCopy } from '@/app/settings/settings-home-copy'

import { REDESIGN_COPY_MODULES, redesignCopyEnglish } from './redesign-copy-keys'
import { registerAppLocale, resetAppLocaleRegistry } from './registry'

afterEach(() => resetAppLocaleRegistry())

/** Every string or function leaf of `english` paired with the pack value it should now render. */
function leaves(english: unknown, resolved: unknown, path: string): [string, unknown][] {
  if (typeof english === 'string') {
    return [[path, resolved]]
  }

  if (typeof english === 'function') {
    return [[path, typeof resolved === 'function' ? resolved('a', 'b', 'c') : resolved]]
  }

  if (Array.isArray(english) || isRecord(english)) {
    return Object.entries(english).flatMap(([key, value]) =>
      leaves(value, (resolved as Record<string, unknown>)[key], `${path}.${key}`)
    )
  }

  return []
}

describe('redesign copy and language packs', () => {
  it('a pack overrides the Korean redesigned Settings home and keeps BMO as its fallback', () => {
    const koreanAbout = settingsHomeCopy('ko').rows.about
    registerAppLocale(
      'ko',
      {
        translations: {
          'redesign.settingsHome.rows.appearance': '화면',
          'redesign.settingsHome.sections.account.title': '계정 및 데이터'
        }
      },
      'backend'
    )

    const copy = settingsHomeCopy('ko')

    expect(copy.rows.appearance).toBe('화면')
    expect(copy.sections.account.title).toBe('계정 및 데이터')
    // Unoverridden Korean strings keep the built-in BMO copy.
    expect(koreanAbout).not.toBe(settingsHomeCopy('en').rows.about)
    expect(copy.rows.about).toBe(koreanAbout)
  })

  it('shows both enabled and total actions in the Korean overview', () => {
    expect(agentOverviewCopy('ko').actionsValue(2, 8)).toBe('전체 8개 중 2개 활성화')
  })

  it.each(['xx', 'ko'])('every exported redesign key reaches its module in %s, including functions and tuple slots', locale => {
    const keys = flattenMessageKeys(redesignCopyEnglish())

    registerAppLocale(
      locale,
      { translations: Object.fromEntries(keys.map(key => [`redesign.${key}`, `@${key}`])) },
      'backend'
    )

    const missed = REDESIGN_COPY_MODULES.flatMap(module =>
      leaves(module.english, module(locale), module.namespace).filter(([path, value]) => value !== `@${path}`)
    )

    expect(missed).toEqual([])
  })
})
