// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'

import { I18nProvider } from '@/i18n'
import { registerAppLocale } from '@/i18n/registry'

import { appearanceThemeCopy } from './appearance-theme-copy'
import { ConfigField } from './config-field'
import { AdvancedGlobalLinks, MoreModelSettingsSection } from './model-settings-unified'
import { redesignNavigationCopy } from './redesign-navigation-copy'
import { SettingsHome } from './settings-home'
import { settingsHomeCopy } from './settings-home-copy'

afterEach(cleanup)

it('provides nonempty Korean copy for every settings home row and all appearance options', () => {
  const en = settingsHomeCopy('en')
  const ko = settingsHomeCopy('ko')

  expect(redesignNavigationCopy('ko').models).toBe('모델')
  expect(ko.modelsRowLabel).toBe('모델 및 대체 모델')
  expect(Object.keys(ko.rows).sort()).toEqual(Object.keys(en.rows).sort())
  expect(Object.values(ko.rows).every(label => /[가-힣]/.test(label))).toBe(true)
  expect(appearanceThemeCopy('ko').colorMode[0]).toBe('색상 모드')
  expect(appearanceThemeCopy('ko').accent[0]).toBe('강조 색상')
  expect(Object.values(appearanceThemeCopy('ko').sidebarViews).map(([label]) => label)).toEqual([
    '기본',
    '촘촘하게',
    '가장 촘촘하게'
  ])
  expect(appearanceThemeCopy('en').colorMode[0]).toBe('Color mode')
})

it('waits for the saved language on Settings home instead of showing default English first', async () => {
  const dispose = registerAppLocale('ko', { translations: { 'commandCenter.settings': '설정' } })
  let finish!: (config: { display: { language: string } }) => void
  const configClient = {
    getConfig: () => new Promise<{ display: { language: string } }>(resolve => { finish = resolve }),
    saveConfig: async () => ({ ok: true })
  }

  try {
    render(
      <MemoryRouter>
        <I18nProvider configClient={configClient}>
          <SettingsHome />
        </I18nProvider>
      </MemoryRouter>
    )

    expect(document.querySelector('[data-slot="settings-home-loading"]')).not.toBeNull()
    expect(screen.queryByText('Models & fallbacks')).toBeNull()
    finish({ display: { language: 'ko' } })

    expect(await screen.findByRole('heading', { name: '설정' })).toBeTruthy()
    expect(screen.getByText('모델 및 대체 모델')).toBeTruthy()
    expect(screen.getByText('설정을 백업하거나 다른 기기로 옮깁니다.')).toBeTruthy()
  } finally {
    cleanup()
    dispose()
  }
})

it('localizes model, advanced and update-setting copy while retaining configuration identifiers', () => {
  const dispose = registerAppLocale('ko', { translations: {} })
  const config = { delegation: { backend: 'model_map' } }
  const onChange = vi.fn()

  render(
    <MemoryRouter>
      <I18nProvider configClient={null} initialLocale="ko">
        <MoreModelSettingsSection auxiliary={null} config={config} moa={null} onOpenSubpage={vi.fn()} />
        <AdvancedGlobalLinks />
        <ConfigField
          onChange={onChange}
          schema={{ type: 'select' }}
          schemaKey="updates.non_interactive_local_changes"
          enumOptions={['stash', 'discard']}
          value="stash"
        />
      </I18nProvider>
    </MemoryRouter>
  )

  expect(screen.getByText('추가 모델 설정')).toBeTruthy()
  expect(screen.getByText('자동')).toBeTruthy()
  expect(screen.getByText('모델 매핑')).toBeTruthy()
  expect(screen.getByText('추가 설정')).toBeTruthy()
  expect(screen.getByText('보관')).toBeTruthy()
  expect(screen.queryByText('Stash')).toBeNull()
  expect(config.delegation.backend).toBe('model_map')
  expect(onChange).not.toHaveBeenCalled()
  cleanup()
  dispose()
})
