import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { LanguageSwitcher } from '@/components/language-switcher'

import { I18nProvider, useI18n } from './context'
import { installRendererLocale } from './profile-provider'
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
  window.localStorage.setItem('hermes.desktop.light.locale.v1', 'en')
  installRendererLocale()

  const mount = () =>
    render(
      <I18nProvider>
        <LanguageSurface />
      </I18nProvider>
    )
  const first = mount()

  expect(screen.getByTestId('save').textContent).toBe('Save')
  fireEvent.click(await screen.findByRole('button', { name: 'Switch language' }))
  fireEvent.change(await screen.findByRole('combobox'), { target: { value: 'ko' } })
  fireEvent.click(await screen.findByRole('option', { name: /한국어/ }))

  await waitFor(() => expect(screen.getByTestId('save').textContent).toBe('저장'))
  expect(document.documentElement.lang).toBe('ko')
  expect(api).not.toHaveBeenCalled()

  first.unmount()
  installRendererLocale()
  mount()
  expect(screen.getByTestId('save').textContent).toBe('저장')
  await waitFor(() => expect(screen.getByTestId('save').textContent).toBe('저장'))

  replaceAppLocaleSource('backend', [{ id: 'ko', translations: { 'common.save': '서버 문구' } }])
  await waitFor(() => expect(screen.getByTestId('save').textContent).toBe('서버 문구'))
  replaceAppLocaleSource('backend', [])
  await waitFor(() => expect(screen.getByTestId('save').textContent).toBe('저장'))
  expect(api).not.toHaveBeenCalled()
})

it('paints Korean offline without persisting an implicit selection', async () => {
  const api = vi.fn()
  window.hermesDesktop = { api, light: true } as unknown as typeof window.hermesDesktop
  installRendererLocale()
  render(
    <I18nProvider>
      <LanguageSurface />
    </I18nProvider>
  )
  expect(screen.getByTestId('save').textContent).toBe('저장')
  await waitFor(() => expect(document.documentElement.lang).toBe('ko'))
  expect(window.localStorage.getItem('hermes.desktop.light.locale.v1')).toBeNull()
  expect(api).not.toHaveBeenCalled()
})
