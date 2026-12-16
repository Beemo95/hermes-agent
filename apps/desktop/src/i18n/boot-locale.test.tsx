import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { $activeGatewayProfile } from '@/store/profile'

import { useI18n } from './context'
import { installRendererLocale, ProfileI18nProvider } from './profile-provider'
import { replaceAppLocaleSource, resetAppLocaleRegistry } from './registry'
import { $requestedLocale, getRuntimeI18nLocale } from './runtime'

function Surface() {
  const { t, locale } = useI18n()
  return (
    <>
      <span data-testid="text">{locale}:{t.common.save}</span>
      <span>{t.boot.webapp.loadingHeadline}</span>
      <span>{t.boot.loadingDesktopHeadline}</span>
      <span>{t.boot.loadingSubtitle}</span>
    </>
  )
}

function launch() {
  installRendererLocale()
  return render(
    <ProfileI18nProvider>
      <Surface />
    </ProfileI18nProvider>
  )
}

const text = () => screen.getByTestId('text').textContent

afterEach(() => {
  cleanup()
  resetAppLocaleRegistry()
  $requestedLocale.set(null)
  $activeGatewayProfile.set('default')
  Reflect.deleteProperty(window, 'hermesDesktop')
  window.localStorage.clear()
})

it.each([{}, { display: { language: 'ko' } }])('paints Korean before and after config and live packs', async config => {
  let finish!: (config: unknown) => void
  const pending = new Promise(resolve => { finish = resolve })
  const api = vi.fn(() => pending)
  const getMachineProfile = vi.fn(async () => ({ locale: 'en-US' }))
  window.hermesDesktop = { api, getMachineProfile } as never

  launch()
  expect(text()).toBe('ko:저장')
  expect(screen.getByText('웹 앱을 불러오는 중…')).toBeTruthy()
  expect(screen.getByText('데스크톱 앱을 불러오는 중…')).toBeTruthy()
  expect(screen.getByText('에이전트가 준비되면 자동으로 열립니다. 잠시만 기다려 주세요.')).toBeTruthy()
  expect(getRuntimeI18nLocale()).toBe('ko')
  expect(document.documentElement.lang).toBe('ko')
  await act(async () => finish(config))
  expect(text()).toBe('ko:저장')
  expect($requestedLocale.get()).toBe('ko')
  expect(getMachineProfile).not.toHaveBeenCalled()
  expect(api).toHaveBeenCalledTimes(1)

  act(() => replaceAppLocaleSource('backend', [{ id: 'ko', translations: { 'common.save': '서버 문구' } }]))
  await waitFor(() => expect(text()).toBe('ko:서버 문구'))
  act(() => replaceAppLocaleSource('backend', []))
  await waitFor(() => expect(text()).toBe('ko:저장'))
  expect(JSON.stringify(window.localStorage)).not.toContain('서버 문구')
})

it.each(['en', 'ja'])('hydrates the saved %s choice synchronously for this profile only', async language => {
  const api = vi.fn().mockResolvedValueOnce({ display: { language } }).mockImplementation(() => new Promise(() => {}))
  window.hermesDesktop = { api } as never
  const initial = launch()
  await waitFor(() => expect(text()?.startsWith(language + ':')).toBe(true))
  initial.unmount()

  const again = launch()
  expect(getRuntimeI18nLocale()).toBe(language)
  if (language === 'en') {
    expect(screen.getByText('Loading the web app...')).toBeTruthy()
    expect(screen.getByText('Loading the desktop app...')).toBeTruthy()
  }
  expect(text()?.startsWith(language + ':')).toBe(true)
  again.unmount()
  $activeGatewayProfile.set('other')
  launch()
  expect(text()).toBe('ko:저장')
})

it('keeps the offline Korean paint on a failed profile read', async () => {
  const api = vi.fn().mockRejectedValue(new Error('unavailable'))
  window.hermesDesktop = { api } as never
  await act(async () => { launch() })
  expect(text()).toBe('ko:저장')
})
