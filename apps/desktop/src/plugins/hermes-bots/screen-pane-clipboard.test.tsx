/**
 * Explicit-paste clipboard bridge (#123089): a native `paste` gesture over the
 * live screen must forward the client's text clipboard to noVNC's
 * `clipboardPasteFrom`, but only while this viewer holds the lease — never on
 * a watch-only stream, and never via polling.
 */

import { act, fireEvent, render, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import type { DisplayStatus } from './screen-connection'
import type * as ScreenConnection from './screen-connection'
import type { RosterRow } from './types'

const rfbs = vi.hoisted(
  () =>
    [] as Array<{
      target: HTMLElement
      viewOnly: boolean
      sendKey: ReturnType<typeof vi.fn>
      loseConnection: () => void
      clipboardPasteFrom: (text: string) => void
    }>
)

vi.mock('@hermes/plugin-sdk', async () => {
  const { useStore } = await import('@nanostores/react')
  const { onGatewayEvent } = await import('../../contrib/events')

  return {
    Button: ({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
      <button {...props}>{children}</button>
    ),
    Codicon: () => null,
    GlyphSpinner: () => null,
    onBrowserZoomSettled: () => () => {},
    Tip: ({ children }: { children: ReactNode }) => <>{children}</>,
    EmptyState: () => null,
    useValue: useStore,
    host: { onEvent: onGatewayEvent, retainProfile: async () => () => {} }
  }
})
vi.mock('./routing', () => {
  const route = { connectionId: 'host-a', mode: 'remote', profile: 'default', targetProfile: 'default' }

  return { botConnectionRoute: () => route, resolveBotConnectionRoute: () => ({ status: 'resolved', route }) }
})
vi.mock('./data', () => ({ botSelectionKey: (bot: RosterRow) => bot.name }))
vi.mock('./i18n', () => ({
  useBots: () => ({
    screen: {
      title: 'Screen',
      youControl: 'You control',
      handBack: 'Hand back',
      takeOver: 'Take over',
      reconnect: 'Reconnect',
      openKeyboard: '키보드 열기',
      streamLost: 'Stream lost'
    }
  })
}))
vi.mock('./screen-connection', async importActual => ({
  ...(await importActual<typeof ScreenConnection>()),
  displayRequest: vi.fn(),
  resolveScreenWsUrl: vi.fn(async () => 'ws://localhost/api/display/ws'),
  isEventForBotScreen: () => false
}))
vi.mock('@novnc/novnc', () => ({
  default: class {
    viewOnly = true
    loseConnection: () => void = () => {}
    sendKey = vi.fn()
    clipboardPasteFrom = vi.fn()
    constructor(target: HTMLElement) {
      rfbs.push(this as never)
      ;(this as unknown as { target: HTMLElement }).target = target
    }
    addEventListener(type: string, callback: (event: { detail?: unknown }) => void) {
      if (type === 'connect') {
        queueMicrotask(() => callback({}))
      } else if (type === 'disconnect') {
        this.loseConnection = () => callback({ detail: { clean: false } })
      }
    }
    disconnect() {}
    focus() {}
  }
}))

import { displayRequest } from './screen-connection'
import { BotScreenPane } from './screen-pane'
import { $screenState, setScreenLease } from './screen-state'

const bot: RosterRow = { name: 'default' }

// `viewer_hash` is the first 12 hex of sha256("this-viewer"); leaseHeldBy() matches on it,
// which is what makes this viewer the lease holder (`iHold`) and puts `client.viewOnly = false`.
const status: DisplayStatus = {
  profile: 'default',
  profile_key: '/home/hermes/.hermes',
  supported: true,
  installed: true,
  missing: [],
  running: true,
  pid: 42,
  display: ':20',
  socket: '/tmp/rfb.sock',
  geometry: '1440x900',
  install_command: null,
  lease: { holder: 'human', viewer_id: null, viewer_hash: 'e0f9a555d558', since: 1, reason: '', epoch: 1 }
}

beforeEach(() => {
  $screenState.set({})
  rfbs.length = 0
  vi.mocked(displayRequest)
    .mockReset()
    .mockResolvedValue({ ...status, ticket: 'test-ticket', viewer_id: 'this-viewer' })
  vi.stubGlobal(
    'WebSocket',
    class {
      binaryType = ''
      addEventListener() {}
      close() {}
    }
  )
})

afterEach(() => vi.unstubAllGlobals())

it('forwards an explicit paste over the canvas to noVNC while holding the lease', async () => {
  const view = render(<BotScreenPane bot={bot} />)
  await waitFor(() => expect(rfbs).toHaveLength(1))
  await waitFor(() => expect(rfbs[0].viewOnly).toBe(false))

  fireEvent.paste(rfbs[0].target, { clipboardData: { getData: () => 'clipboard-test-123' } })

  expect(rfbs[0].clipboardPasteFrom).toHaveBeenCalledWith('clipboard-test-123')
  view.unmount()
})

it('drops a paste while this viewer only watches (no lease)', async () => {
  vi.mocked(displayRequest).mockResolvedValue({
    ...status,
    lease: { ...status.lease, viewer_hash: 'someone-else' },
    ticket: 'test-ticket',
    viewer_id: 'this-viewer'
  })

  const view = render(<BotScreenPane bot={bot} />)
  await waitFor(() => expect(rfbs).toHaveLength(1))
  await waitFor(() => expect(rfbs[0].viewOnly).toBe(true))

  fireEvent.paste(rfbs[0].target, { clipboardData: { getData: () => 'clipboard-test-123' } })

  expect(rfbs[0].clipboardPasteFrom).not.toHaveBeenCalled()
  view.unmount()
})

it("drops a paste over the bridge's 256 KiB cut-text cap instead of forwarding it", async () => {
  const view = render(<BotScreenPane bot={bot} />)
  await waitFor(() => expect(rfbs).toHaveLength(1))
  await waitFor(() => expect(rfbs[0].viewOnly).toBe(false))

  const oversized = 'a'.repeat(256 * 1024 + 1)
  fireEvent.paste(rfbs[0].target, { clipboardData: { getData: () => oversized } })

  expect(rfbs[0].clipboardPasteFrom).not.toHaveBeenCalled()
  view.unmount()
})

function enableTouchWebapp() {
  document.documentElement.dataset.hermesDesktopHost = 'browser'
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
}

afterEach(() => {
  delete document.documentElement.dataset.hermesDesktopHost
})

it('focuses the touch keyboard synchronously and forwards only committed text and editing keys', async () => {
  enableTouchWebapp()
  const view = render(<BotScreenPane bot={bot} />)
  const button = await view.findByRole('button', { name: '키보드 열기' })

  await waitFor(() => expect(button.hasAttribute('disabled')).toBe(false))
  fireEvent.click(button)
  const field = view.getByRole('textbox', { name: '키보드 열기' })

  expect(document.activeElement).toBe(field)
  fireEvent.paste(field, { clipboardData: { getData: () => 'touch-paste' } })
  expect(rfbs[0].clipboardPasteFrom).toHaveBeenCalledWith('touch-paste')
  fireEvent.compositionStart(field)
  fireEvent.input(field, { data: 'ㅎ', inputType: 'insertCompositionText', isComposing: true })
  fireEvent.input(field, { data: '한', inputType: 'insertCompositionText' })
  fireEvent.keyDown(field, { key: 'Enter', isComposing: true })
  expect(rfbs[0].sendKey).not.toHaveBeenCalled()
  fireEvent.compositionEnd(field, { data: '한' })
  fireEvent.input(field, { data: '한', inputType: 'insertText' })
  fireEvent.input(field, { data: 'a😀', inputType: 'insertText' })
  fireEvent.input(field, { inputType: 'deleteContentBackward' })
  fireEvent.input(field, { inputType: 'insertLineBreak' })
  fireEvent.keyDown(field, { key: 'Backspace' })
  fireEvent.keyDown(field, { key: 'Enter' })
  expect(rfbs[0].sendKey.mock.calls.flat()).toEqual([0x0100d55c, 97, 0x0101f600, 0xff08, 0xff0d, 0xff08, 0xff0d])

  fireEvent.compositionStart(field)
  act(() => {
    setScreenLease(bot, { ...status.lease!, viewer_hash: 'someone-else', epoch: 2 })
    fireEvent.compositionEnd(field, { data: '가' })
  })
  expect(rfbs[0].sendKey).toHaveBeenCalledTimes(7)
  expect(view.queryByRole('button', { name: '키보드 열기' })).toBeNull()
  expect(field.isConnected).toBe(false)
  view.unmount()
})

it('does not offer the touch keyboard to a watch-only viewer', async () => {
  enableTouchWebapp()
  vi.mocked(displayRequest).mockResolvedValue({
    ...status,
    lease: { ...status.lease, viewer_hash: 'someone-else' },
    ticket: 'test-ticket',
    viewer_id: 'this-viewer'
  })
  const view = render(<BotScreenPane bot={bot} />)

  await waitFor(() => expect(rfbs).toHaveLength(1))
  expect(view.queryByRole('button', { name: '키보드 열기' })).toBeNull()
  expect(view.queryByRole('textbox')).toBeNull()
  view.unmount()
})

it('drops an unfinished composition on disconnect and disables the keyboard', async () => {
  enableTouchWebapp()
  const view = render(<BotScreenPane bot={bot} />)
  const button = await view.findByRole('button', { name: '키보드 열기' })

  await waitFor(() => expect(button.hasAttribute('disabled')).toBe(false))
  fireEvent.click(button)
  const field = view.getByRole('textbox', { name: '키보드 열기' })

  fireEvent.compositionStart(field)
  act(() => {
    rfbs[0].loseConnection()
    fireEvent.compositionEnd(field, { data: '한' })
  })
  expect(button.hasAttribute('disabled')).toBe(true)
  expect(rfbs[0].sendKey).not.toHaveBeenCalled()
  view.unmount()
})

it('keeps the original desktop controls even on touch-capable Electron', async () => {
  enableTouchWebapp()
  document.documentElement.dataset.hermesDesktopHost = 'electron'
  const view = render(<BotScreenPane bot={bot} />)

  await waitFor(() => expect(rfbs[0].viewOnly).toBe(false))
  expect(view.queryByRole('button', { name: '키보드 열기' })).toBeNull()
  expect(view.queryByRole('textbox')).toBeNull()
  view.unmount()
})
