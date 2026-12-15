import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import type { HermesConnection } from '@/global'
import { $connection } from '@/store/session'
import { $shellChoice } from '@/store/shell-variant'

import { $widthClass } from '../redesign/breakpoints'
import { OverlayView, RouteTileContext } from './overlay-view'

afterEach(() => {
  cleanup()
  $connection.set(null)
  $shellChoice.set(null)
  $widthClass.set('wide')
})

const withNativeControls = (nativeOverlayWidth: number) =>
  $connection.set({
    isFullscreen: false,
    nativeOverlayWidth,
    windowButtonPosition: null
  } as HermesConnection)

it('keeps one compact menu and the Settings back action above the content, never in a route tile', () => {
  $shellChoice.set(true)
  $widthClass.set('compact')
  const close = vi.fn()
  const overlay = (
    <OverlayView back hideClose onClose={close}>
      <h1>Settings</h1>
    </OverlayView>
  )
  const { container, rerender } = render(overlay)
  const bar = container.querySelector('[data-slot="overlay-compact-header"]')!

  expect(bar.querySelectorAll('[data-slot="portal-workspace-page-nav-toggle"]')).toHaveLength(1)
  expect(bar.nextElementSibling?.contains(screen.getByRole('heading'))).toBe(true)
  expect(container.querySelector('[data-slot="overlay-chrome-start"]')).toBeNull()
  fireEvent.click(bar.querySelector('[data-slot="overlay-back"]')!)
  expect(close).toHaveBeenCalledOnce()

  act(() => $widthClass.set('medium'))
  expect(container.querySelector('[data-slot="overlay-compact-header"]')).toBeNull()
  expect(container.querySelector('[data-slot="overlay-chrome-start"] [data-slot="overlay-back"]')).not.toBeNull()

  act(() => $widthClass.set('compact'))
  rerender(<RouteTileContext.Provider value={true}>{overlay}</RouteTileContext.Provider>)
  expect(container.querySelector('[data-slot="overlay-compact-header"]')).toBeNull()
  expect(container.querySelector('[data-slot="overlay-chrome-start"]')).toBeNull()
})

it('keeps compact page controls above loading, error and detail content without adding chrome to classic dialogs', () => {
  $shellChoice.set(true)
  $widthClass.set('compact')
  const close = vi.fn()
  const view = (status: string) => (
    <OverlayView onClose={close} titlebarActions={<button type="button">Refresh</button>}>
      <h1>{status}</h1>
    </OverlayView>
  )
  const { container, rerender } = render(view('Loading'))

  for (const status of ['Loading', 'Error', 'Details']) {
    rerender(view(status))
    const bar = container.querySelector('[data-slot="overlay-compact-header"]')!

    expect(bar.querySelectorAll('[data-slot="portal-workspace-page-nav-toggle"]')).toHaveLength(1)
    expect(bar.contains(screen.getByRole('button', { name: 'Refresh' }))).toBe(true)
    expect(bar.contains(screen.getByRole('button', { name: 'Close' }))).toBe(true)
    expect(bar.nextElementSibling?.contains(screen.getByRole('heading', { name: status }))).toBe(true)
    expect(container.querySelector('[data-slot="overlay-nav-toggle"]')).toBeNull()
  }

  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(close).toHaveBeenCalledOnce()
  act(() => $shellChoice.set(false))
  expect(container.querySelector('[data-slot="overlay-compact-header"]')).toBeNull()
  expect(screen.getByRole('button', { name: 'Refresh' })).toBeTruthy()
})

it('keeps full-page destinations open on background clicks and closes explicitly', () => {
  $shellChoice.set(true)
  const close = vi.fn()
  const { container } = render(<OverlayView onClose={close}>Settings</OverlayView>)
  const surface = container.querySelector('[data-overlay-surface]')!

  fireEvent.click(surface)
  expect(close).not.toHaveBeenCalled()
  // No window band and no page toolbar: the card starts at the frame's top edge.
  expect(container.querySelector('[data-slot="page-toolbar"]')).toBeNull()
  fireEvent.keyDown(window, { key: 'Escape' })
  expect(close).toHaveBeenCalledOnce()
})

it('restores backdrop dismissal when switching back to the classic layout', () => {
  $shellChoice.set(true)
  const close = vi.fn()
  const { container } = render(<OverlayView onClose={close}>Settings</OverlayView>)

  act(() => $shellChoice.set(false))
  expect(screen.queryByRole('button', { name: 'Back' })).toBeNull()
  expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy()
  fireEvent.click(container.querySelector('[data-overlay-surface]')!)
  expect(close).toHaveBeenCalledOnce()
})

it('dismisses a nested dialog before the page and restores its trigger focus', async () => {
  $shellChoice.set(true)
  const close = vi.fn()
  render(
    <OverlayView onClose={close}>
      <Dialog>
        <DialogTrigger>Confirm action</DialogTrigger>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>Confirmation</DialogTitle>
          <button>Continue</button>
        </DialogContent>
      </Dialog>
    </OverlayView>
  )
  const trigger = screen.getByRole('button', { name: 'Confirm action' })
  trigger.focus()
  fireEvent.click(trigger)
  expect(screen.getByRole('dialog')).toBeTruthy()
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(close).not.toHaveBeenCalled()
  await vi.waitFor(() => expect(document.activeElement).toBe(trigger))
  fireEvent.keyDown(trigger, { key: 'Escape' })
  expect(close).toHaveBeenCalledOnce()
})

it('moves keyboard focus into the page on mount and hands it back on close (redesign)', () => {
  $shellChoice.set(true)
  // Stand in for the background the page covers: the chat composer and the live global-nav rail.
  const background = render(<button>Background</button>).getByRole('button')
  background.focus()
  expect(document.activeElement).toBe(background)

  const { container, unmount } = render(<OverlayView onClose={() => undefined}>Settings</OverlayView>)
  const surface = container.querySelector('[data-overlay-surface]')!

  expect(document.activeElement).toBe(surface)
  expect(surface.getAttribute('tabindex')).toBe('-1')

  unmount()
  expect(document.activeElement).toBe(background)
})

it('leaves focus on a control that autofocused itself inside the page (redesign)', () => {
  $shellChoice.set(true)
  render(
    <OverlayView onClose={() => undefined}>
      <input aria-label="Search" autoFocus />
    </OverlayView>
  )

  expect(document.activeElement).toBe(screen.getByLabelText('Search'))
})

it('never moves focus in the classic card', () => {
  $shellChoice.set(false)
  const background = render(<button>Background</button>).getByRole('button')
  background.focus()

  const { container } = render(<OverlayView onClose={() => undefined}>Settings</OverlayView>)
  const surface = container.querySelector('[data-overlay-surface]')!

  expect(document.activeElement).toBe(background)
  expect(surface.getAttribute('tabindex')).toBeNull()
})

// The regression: on Windows/Linux the native min/max/close overlay holds the window's top-right
// corner. The redesign page runs flush to that corner, so its floating close landed on the native X
// because the shell publishes --titlebar-tools-right only to its own subtree, and the overlay (a
// sibling of that subtree) read 0. The overlay root re-pins the real footprint instead.
it('clears the native caption buttons in the redesign page (Windows/Linux)', () => {
  $shellChoice.set(true)
  withNativeControls(144)
  const { container } = render(<OverlayView onClose={() => undefined}>Settings</OverlayView>)
  const surface = container.querySelector<HTMLElement>('[data-overlay-surface]')!

  expect(surface.style.getPropertyValue('--window-controls-right')).toBe('144px')
})

it('reserves the renderer-drawn cluster in rem so a page scales with the app font', () => {
  $shellChoice.set(true)
  $connection.set({
    customWindowControls: true,
    isFullscreen: false,
    nativeOverlayWidth: 144,
    windowButtonPosition: null
  } as HermesConnection)
  const { container } = render(<OverlayView onClose={() => undefined}>Settings</OverlayView>)
  const surface = container.querySelector<HTMLElement>('[data-overlay-surface]')!

  // Same 144 CSS px at the default 16px root, but the string scales with the DOM cluster.
  expect(surface.style.getPropertyValue('--window-controls-right')).toBe('calc(3 * 2.875rem + 0.375rem + 1px)')

  // Fullscreen hides the cluster; a page takes the whole width again.
  $connection.set({
    customWindowControls: true,
    isFullscreen: true,
    nativeOverlayWidth: 0,
    windowButtonPosition: null
  } as HermesConnection)
  const fullscreen = render(<OverlayView onClose={() => undefined}>Settings</OverlayView>)
  const fullscreenSurface = fullscreen.container.querySelector<HTMLElement>('[data-overlay-surface]')!

  expect(fullscreenSurface.style.getPropertyValue('--window-controls-right')).toBe('0px')
  fullscreen.unmount()
})

it('reserves nothing where the platform paints no native caption buttons (macOS lights sit at the start, web has no titlebar)', () => {
  $shellChoice.set(true)
  withNativeControls(0)
  const { container } = render(<OverlayView onClose={() => undefined}>Settings</OverlayView>)
  const surface = container.querySelector<HTMLElement>('[data-overlay-surface]')!

  // max(--portal-space-tight, 0px) leaves the close exactly where it is today.
  expect(surface.style.getPropertyValue('--window-controls-right')).toBe('0px')
})

it('marks the classic titlebar as drag chrome and carves its floating badge out', () => {
  $shellChoice.set(false)
  const { container } = render(
    <OverlayView edgeBadge={<button type="button">Search settings</button>} onClose={() => undefined}>
      Settings
    </OverlayView>
  )
  const band = container.querySelector<HTMLElement>('[data-window-drag]')
  const badge = screen.getByRole('button', { name: 'Search settings' }).parentElement!

  expect(band).not.toBeNull()
  expect(badge.className).toContain('[-webkit-app-region:no-drag]')
  expect(band!.contains(badge)).toBe(false)
})
