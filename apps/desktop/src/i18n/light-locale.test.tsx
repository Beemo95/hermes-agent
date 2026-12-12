import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { LanguageSwitcher } from '@/components/language-switcher'

import { I18nProvider, useI18n } from './context'
import { languageOptions } from './languages'
import { installLightLocale } from './light-locale'
import { replaceAppLocaleSource, resetAppLocaleRegistry } from './registry'

function LanguageSurface() {
  const { t } = useI18n()

  return (
    <>
      <LanguageSwitcher />
      <span data-testid="save">{t.common.save}</span>
    </>
  )
}

afterEach(() => {
  cleanup()
  resetAppLocaleRegistry()
  window.localStorage.removeItem('hermes.desktop.light.locale.v1')
  Reflect.deleteProperty(window, 'hermesDesktop')
})

it('selects the bundled Korean locale without a Gateway and restores it after remount', async () => {
  Element.prototype.scrollIntoView ??= () => undefined
  const api = vi.fn().mockRejectedValue(new Error('Gateway unavailable'))
  window.hermesDesktop = { api, light: true } as unknown as typeof window.hermesDesktop
  installLightLocale()

  const mount = () =>
    render(
      <I18nProvider>
        <LanguageSurface />
      </I18nProvider>
    )
  const first = mount()

  fireEvent.click(await screen.findByRole('button', { name: 'Switch language' }))
  fireEvent.change(await screen.findByRole('combobox'), { target: { value: 'ko' } })
  fireEvent.click(await screen.findByRole('option', { name: /한국어/ }))

  await waitFor(() => expect(screen.getByTestId('save').textContent).toBe('저장'))
  expect(document.documentElement.lang).toBe('ko')
  expect(api).not.toHaveBeenCalled()

  first.unmount()
  mount()
  await waitFor(() => expect(screen.getByTestId('save').textContent).toBe('저장'))

  replaceAppLocaleSource('backend', [{ id: 'ko', translations: { 'common.save': '서버 문구' } }])
  await waitFor(() => expect(screen.getByTestId('save').textContent).toBe('서버 문구'))
  replaceAppLocaleSource('backend', [])
  await waitFor(() => expect(screen.getByTestId('save').textContent).toBe('저장'))
  expect(api).not.toHaveBeenCalled()
})

it('does not register the Light fallback in the Webapp or bundled Desktop', () => {
  installLightLocale()

  expect(languageOptions().some(language => language.id === 'ko')).toBe(false)
})
