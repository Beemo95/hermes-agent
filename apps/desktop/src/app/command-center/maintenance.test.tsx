import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { load } from 'js-yaml'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type * as HermesApi from '@/hermes'
import { getActionStatus, runDebugShare, setApiRequestConnection, setApiRequestProfile } from '@/hermes'
import { I18nProvider } from '@/i18n'
import { syncBackendLocalePacks } from '@/i18n/backend-packs'
import { resolveTranslations, unregisterAppLocaleSource } from '@/i18n/registry'
import { $desktopActionTasks } from '@/store/activity'
import { $confirmRequest, settleConfirm } from '@/store/confirm'

import koreanYaml from '../../../../../locales/ko.desktop.yaml?raw'

import { MaintenancePanel } from './maintenance'

// The backend spawns each op under one fixed action name ('doctor', 'security-audit',
// 'backup', 'curator-run'), a re-spawn replaces the record under that name, and
// /api/actions/<name>/status reports the latest run. The fake keeps that contract.
const runs: Record<string, number> = {}
const running: Record<string, boolean> = {}
let nextRunStaysRunning = false

function spawn(name: string) {
  runs[name] = (runs[name] ?? 0) + 1
  running[name] = nextRunStaysRunning

  return Promise.resolve({ name, ok: true, pid: 1000 + runs[name] })
}

vi.mock('@/hermes', async importOriginal => ({
  ...(await importOriginal<typeof HermesApi>()),
  getActionStatus: vi.fn(async (name: string) => ({
    exit_code: running[name] ? null : 0,
    lines: [`${name} run ${runs[name]} output`],
    name,
    pid: 1000 + runs[name],
    running: running[name]
  })),
  getCuratorStatus: vi.fn(() => new Promise(() => {})),
  getMemoryStatus: vi.fn(() => new Promise(() => {})),
  runDebugShare: vi.fn(async () => ({ destination: 'nous' as const, expires_at: '2026-12-25T00:00:00Z', ok: true, redacted: true, upload_id: 'diag-123', view_url: 'https://portal.example/diag/diag-123' })),
  runDoctor: vi.fn(() => spawn('doctor')),
  runSecurityAudit: vi.fn(() => spawn('security-audit'))
}))

const hostSupport = vi.hoisted(() => ({ configFile: true }))

vi.mock('../hooks/use-host-support', () => ({
  useHostSupport: () => ({ configFile: hostSupport.configFile, realBrowserProfile: true })
}))

beforeEach(() => {
  hostSupport.configFile = true

  for (const key of Object.keys(runs)) {
    delete runs[key]
    delete running[key]
  }

  nextRunStaysRunning = false
  $desktopActionTasks.set({})
  vi.mocked(getActionStatus).mockClear()
  vi.mocked(runDebugShare).mockClear()
})

afterEach(cleanup)

const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement

const NOUS_SHARE = { destination: 'nous' as const, expires_at: '2026-12-25T00:00:00Z', ok: true, redacted: true, upload_id: 'diag-123', view_url: 'https://portal.example/diag/diag-123' }

describe('MaintenancePanel action tail', () => {
  it('tails a second run of the same op', async () => {
    render(<MaintenancePanel />)

    await act(async () => void fireEvent.click(button('Run doctor')))
    await screen.findByText('doctor run 1 output')

    nextRunStaysRunning = true
    await act(async () => void fireEvent.click(button('Run doctor')))

    await screen.findByText('doctor run 2 output')
    expect(vi.mocked(getActionStatus)).toHaveBeenCalledTimes(2)
    expect(screen.getByText('Running...')).toBeTruthy()
    expect(button('Run doctor').disabled).toBe(true)
    expect($desktopActionTasks.get().doctor?.status).toMatchObject({ pid: 1002, running: true })
  })

  it('tails a different op launched after the first', async () => {
    render(<MaintenancePanel />)

    await act(async () => void fireEvent.click(button('Run doctor')))
    await screen.findByText('doctor run 1 output')

    nextRunStaysRunning = true
    await act(async () => void fireEvent.click(button('Security audit')))

    await screen.findByText('security-audit run 1 output')
    expect(vi.mocked(getActionStatus)).toHaveBeenLastCalledWith('security-audit', 200)
    expect(button('Security audit').disabled).toBe(true)
  })
})

describe('MaintenancePanel debug share', () => {
  it('keeps the private full-log notice when an old Korean overlay is still installed', async () => {
    const current = load(koreanYaml) as Record<string, string>
    const messages = {
      ...current,
      'commandCenter.maintenance.debugShareConfirm': '디버그 보고서를 공개 텍스트 공유 서비스에 업로드할까요?',
      'commandCenter.maintenance.debugShareConfirmDesc': '공개 텍스트 공유 서비스에 요약 정보를 업로드합니다. Hermes, Python 및 OS 버전, 연결된 플랫폼 및 도구 모음 이름, 설정 키 이름(값 제외), 경고 및 오류 건수가 포함됩니다. 로그 본문이나 메시지 텍스트는 포함되지 않습니다. 게시물은 6시간 후 자동으로 삭제됩니다. paste.rs에 연결할 수 없어 dpaste.com으로 대체하는 경우 하루 동안 공개되며 조기에 삭제할 수 없습니다.',
      'commandCenter.maintenance.debugShareDesc': '요약 정보(버전, 설정 키, 오류 건수, 로그 본문 제외)를 업로드하고 공유 링크 받기(6시간 후 자동 삭제)',
      'commandCenter.maintenance.debugShareRunning': '디버그 보고서 업로드 중...',
      'commandCenter.maintenance.debugShareLinks': '공유 링크',
      'commandCenter.maintenance.debugShareSend': 'Nous에 자료 전송'
    }

    await syncBackendLocalePacks(async <T,>(method: string) =>
      (method === 'i18n.languages' ? [{ id: 'ko' }] : { messages }) as T, 'ko')

    try {
      render(
        <I18nProvider configClient={null} initialLocale="ko">
          <MaintenancePanel />
        </I18nProvider>
      )
      const copy = resolveTranslations('ko').commandCenter.maintenance
      expect(copy.debugShareRunning).toBe(current['commandCenter.maintenance.debugShareRunning'])
      expect(screen.getByText(/전체 로그.*14일/)).toBeTruthy()
      await act(async () => void fireEvent.click(button('디버그 정보 공유')))
      expect($confirmRequest.get()?.confirmLabel).toBe('Nous에 자료 전송')
      expect($confirmRequest.get()?.title).toMatch(/Nous.*비공개/)
      expect($confirmRequest.get()?.description).toMatch(/전체 로그.*대화 내용.*14일/)
      expect($confirmRequest.get()?.description).not.toMatch(/paste[.]rs|6시간|본문이나 메시지 텍스트는 포함되지/)
      expect(vi.mocked(runDebugShare)).not.toHaveBeenCalled()
      await act(async () => settleConfirm(false))
      expect(vi.mocked(runDebugShare)).not.toHaveBeenCalled()

      await act(async () => void fireEvent.click(button('디버그 정보 공유')))
      await act(async () => settleConfirm(true))
      expect(vi.mocked(runDebugShare)).toHaveBeenCalledTimes(1)
      expect(await screen.findByText('Nous 팀에 비공개로 전송했습니다')).toBeTruthy()
      expect(screen.getByText('직원용 링크: https://portal.example/diag/diag-123')).toBeTruthy()
      expect(screen.getByText('참조 ID: diag-123')).toBeTruthy()
      expect(screen.queryByText(/paste[.]rs|6시간|공유 링크/)).toBeNull()
    } finally {
      settleConfirm(false)
      cleanup()
      unregisterAppLocaleSource('backend')
    }
  })

  // The backend refuses an unconfirmed upload (#94876); the panel must ask first.
  it('uploads nothing when the confirmation is cancelled', async () => {
    render(<MaintenancePanel />)

    await act(async () => void fireEvent.click(button('Debug share')))
    expect($confirmRequest.get()?.destructive).toBe(true)
    await act(async () => settleConfirm(false))

    expect(vi.mocked(runDebugShare)).not.toHaveBeenCalled()
  })

  it('uploads only after the user confirms', async () => {
    render(<MaintenancePanel />)

    await act(async () => void fireEvent.click(button('Debug share')))
    expect(vi.mocked(runDebugShare)).not.toHaveBeenCalled()
    await act(async () => settleConfirm(true))

    expect(vi.mocked(runDebugShare)).toHaveBeenCalledTimes(1)
  })

  // Profile shortcuts stay live behind the modal: the upload must publish the
  // logs of the profile the user confirmed for, not whichever is active later.
  it('uploads the profile that was active when the confirmation opened', async () => {
    const actual = await vi.importActual<typeof HermesApi>('@/hermes')
    const api = vi.fn(async (_request: { connectionId?: string; path: string; profile?: string }) => NOUS_SHARE)
    vi.stubGlobal('hermesDesktop', { api })
    vi.mocked(runDebugShare).mockImplementationOnce(actual.runDebugShare)
    setApiRequestConnection('gw-a')
    setApiRequestProfile('alpha')

    try {
      render(<MaintenancePanel />)

      await act(async () => void fireEvent.click(button('Debug share')))
      setApiRequestConnection('gw-b')
      setApiRequestProfile('beta')
      await act(async () => settleConfirm(true))

      expect(api).toHaveBeenCalledTimes(1)
      expect(api.mock.calls[0][0]).toMatchObject({ connectionId: 'gw-a', path: '/api/ops/debug-share', profile: 'alpha' })
    } finally {
      setApiRequestConnection(null)
      setApiRequestProfile(null)
      vi.unstubAllGlobals()
    }
  })

  // `hermes debug share --nous`, never the public paste: the consent the request carries is the
  // Nous one, so an older backend (whose route only knows `consent`) refuses instead of pasting.
  it('asks for Nous-private consent and sends only that consent', async () => {
    const actual = await vi.importActual<typeof HermesApi>('@/hermes')
    const api = vi.fn(async (_request: { body?: unknown; path: string }) => NOUS_SHARE)
    vi.stubGlobal('hermesDesktop', { api })
    vi.mocked(runDebugShare).mockImplementationOnce(actual.runDebugShare)

    try {
      render(<MaintenancePanel />)

      await act(async () => void fireEvent.click(button('Debug share')))
      expect($confirmRequest.get()?.title).toBe('Send debug report privately to the Nous team?')
      expect($confirmRequest.get()?.description).toMatch(/not a public paste/)
      await act(async () => settleConfirm(true))

      expect(api).toHaveBeenCalledTimes(1)
      expect(api.mock.calls[0][0].body).toEqual({ nous_consent: true })
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('shows the private Nous reference, not public paste links', async () => {
    render(<MaintenancePanel />)

    await act(async () => void fireEvent.click(button('Debug share')))
    await act(async () => settleConfirm(true))

    expect(await screen.findByText('Sent privately to the Nous team')).toBeTruthy()
    expect(screen.getByText('Staff link: https://portal.example/diag/diag-123')).toBeTruthy()
    expect(screen.getByText('Reference ID: diag-123')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Copy ID' })).toBeTruthy()
  })

  // An older backend only knows the public-paste `consent` field and refuses `nous_consent`
  // with this exact 400: nothing was sent, and the user must update Hermes, not retry.
  it('says the connected Hermes is too old when it refuses the private share', async () => {
    vi.mocked(runDebugShare).mockRejectedValueOnce(
      new Error('400: {"detail":"Debug share requires explicit consent (consent: true)"}')
    )
    render(<MaintenancePanel />)

    await act(async () => void fireEvent.click(button('Debug share')))
    await act(async () => settleConfirm(true))

    expect(await screen.findByText(/too old for private debug sharing\. Update Hermes/)).toBeTruthy()
    expect(screen.queryByText(/requires explicit consent/)).toBeNull()
  })

  it('keeps the current backend’s own refusal as it is', async () => {
    vi.mocked(runDebugShare).mockRejectedValueOnce(
      new Error('400: {"detail":"... requires explicit consent (nous_consent: true); update the app if it still sends consent: true"}')
    )
    render(<MaintenancePanel />)

    await act(async () => void fireEvent.click(button('Debug share')))
    await act(async () => settleConfirm(true))

    expect(await screen.findByText(/nous_consent: true/)).toBeTruthy()
    expect(screen.queryByText(/too old for private debug sharing/)).toBeNull()
  })
})

describe('MaintenancePanel backup', () => {
  it('is off, with the reason, where the backend has no config.yaml to copy (a cloud agent)', () => {
    hostSupport.configFile = false
    render(<MaintenancePanel />)

    expect(button('Create backup').disabled).toBe(true)
    expect(screen.getByText(/settings live in remote configuration/)).toBeTruthy()
    expect(button('Run doctor').disabled).toBe(false)
  })
})
