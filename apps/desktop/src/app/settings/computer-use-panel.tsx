import { useCallback, useEffect, useRef, useState } from 'react'

import { useKoreanUi } from '@/i18n/use-korean-ui'
import { Button } from '@/components/ui/button'
import { getActionStatus, getComputerUseStatus, grantComputerUsePermissions, type ProfileScope } from '@/hermes'
import { useI18n } from '@/i18n'
import { koreanCopy } from '@/lib/shell-copy'
import { AlertTriangle, Check, ExternalLink, Loader2, RefreshCw, X } from '@/lib/icons'
import { upsertDesktopActionTask } from '@/store/activity'
import { notify, notifyError } from '@/store/notifications'
import type { ComputerUseStatus } from '@/types/hermes'

import { Pill } from './primitives'

interface ComputerUsePanelProps {
  /** Re-read the parent toolset list after a permission/install change so the
   *  "Configured / Needs keys" pill stays in sync. */
  onConfiguredChange?: () => void
  profile?: ProfileScope
}

// Per-OS one-liner shown when there's no TCC grant flow (Windows/Linux). macOS
// drives the permission rows instead, so it has no entry here.
const PLATFORM_NOTE: Record<string, string> = {
  linux: 'Drives your desktop via the X11/XWayland accessibility stack — no permission prompt.',
  win32: 'First run may trigger a Windows SmartScreen prompt for the cua-driver UIAccess worker — allow it.'
}

const PLATFORM_NOTE_KO: Record<string, string> = {
  linux: 'X11/XWayland의 접근성 기능으로 데스크톱을 조작합니다. 별도 권한 요청은 없습니다.',
  win32: '처음 실행할 때 cua-driver UIAccess에 대한 Windows SmartScreen 알림이 뜨면 허용하세요.'
}

function tone(granted: boolean | null) {
  return granted === true ? 'primary' : 'muted'
}

function GrantIcon({ granted }: { granted: boolean | null }) {
  const Icon = granted === true ? Check : granted === false ? X : AlertTriangle

  return <Icon className="size-3" />
}

function PermissionRow({ granted, label, hint }: { granted: boolean | null; label: string; hint: string }) {
  const ko = useKoreanUi()
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background/55 p-2.5">
      <div className="min-w-0">
        <span className="text-sm font-medium">{label}</span>
        <p className="mt-0.5 text-[0.7rem] text-muted-foreground">{hint}</p>
      </div>
      <Pill tone={tone(granted)}>
        <GrantIcon granted={granted} />
        {granted === true ? (ko ? '허용됨' : 'Granted') : granted === false ? (ko ? '허용 안 됨' : 'Not granted') : (ko ? '알 수 없음' : 'Unknown')}
      </Pill>
    </div>
  )
}

/**
 * Cross-platform Computer Use preflight card.
 *
 * cua-driver runs on macOS, Windows, and Linux, but readiness differs: macOS
 * needs two TCC grants (Accessibility + Screen Recording) that attach to
 * cua-driver's own `com.trycua.driver` identity — not Hermes — and are
 * requested via `cua-driver permissions grant` (dialog attributed to
 * CuaDriver). Windows/Linux have no TCC toggles, so readiness is driver health
 * from `cua-driver doctor`. The backend folds both into one `ready` signal.
 *
 * Binary install/upgrade stays in the cua-driver provider's post-setup runner
 * below this card (the generic ToolsetConfigPanel).
 */
export function ComputerUsePanel({ onConfiguredChange, profile }: ComputerUsePanelProps) {
  const ko = useKoreanUi()
  const { t } = useI18n()
  const [status, setStatus] = useState<ComputerUseStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [granting, setGranting] = useState(false)
  const activeRef = useRef(false)

  const refresh = useCallback(async () => {
    try {
      setStatus(await getComputerUseStatus(profile))
    } catch (err) {
      notifyError(err, koreanCopy('Could not read Computer Use status', '컴퓨터 사용 상태를 확인하지 못했습니다.'))
    } finally {
      setLoading(false)
    }
  }, [profile])

  // eslint-disable-next-line hermes-desktop/no-atom-mirrored-ref -- legitimate non-atom ref write (see eslint rule comment)
  useEffect(() => {
    activeRef.current = true
    void refresh()

    return () => void (activeRef.current = false)
  }, [refresh])

  const grant = useCallback(async () => {
    setGranting(true)

    try {
      const started = await grantComputerUsePermissions(profile)

      if (!started.ok) {
        notifyError(new Error('spawn failed'), koreanCopy('Could not request permissions', '권한을 요청하지 못했습니다.'))

        return
      }

      notify({
        kind: 'info',
        title: koreanCopy('Approve in System Settings', '시스템 설정에서 권한을 허용하세요'),
        message: koreanCopy('macOS will show a permission dialog attributed to CuaDriver. Approve it, then return here.', 'macOS에 CuaDriver 권한 요청이 표시됩니다. 허용한 다음 여기로 돌아오세요.')
      })

      // The driver waits for the user to flip the switch — poll until it exits.
      for (let attempt = 0; attempt < 150 && activeRef.current; attempt += 1) {
        await new Promise(resolve => window.setTimeout(resolve, 1500))

        if (!activeRef.current) {
          break
        }

        const polled = await getActionStatus(started.name, 200, profile)
        upsertDesktopActionTask(polled)

        if (!polled.running) {
          break
        }
      }

      if (activeRef.current) {
        await refresh()
        onConfiguredChange?.()
      }
    } catch (err) {
      if (activeRef.current) {
        notifyError(err, koreanCopy('Could not request permissions', '권한을 요청하지 못했습니다.'))
      }
    } finally {
      if (activeRef.current) {
        setGranting(false)
      }
    }
  }, [onConfiguredChange, profile, refresh])

  if (loading) {
    return (
      <div className="flex items-center gap-2 px-1 text-xs text-muted-foreground">
        <Loader2 className="size-3.5 animate-spin" />
        {ko ? '컴퓨터 사용 상태를 확인하는 중…' : 'Checking Computer Use status…'}
      </div>
    )
  }

  if (!status) {
    return null
  }

  if (!status.platform_supported) {
    return (
      <p className="px-1 text-xs text-muted-foreground">
        {ko
          ? `이 플랫폼(${status.platform})에서는 컴퓨터 사용 기능을 지원하지 않습니다.`
          : `Computer Use isn't supported on this platform (${status.platform}).`}
      </p>
    )
  }

  if (!status.installed) {
    return (
      <p className="px-1 text-xs text-muted-foreground">
        {ko ? '이 컴퓨터를 조작하려면 아래에서 cua-driver를 설치하세요.' : 'Install the cua-driver backend below to drive this machine.'}
        {status.can_grant && (ko ? ' 그런 다음 여기서 손쉬운 사용과 화면 기록을 허용하세요.' : ' Then grant Accessibility and Screen Recording here.')}
      </p>
    )
  }

  const failingChecks = status.checks.filter(c => c.status !== 'ok')

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="min-w-0">
          {status.can_grant ? (
            <p className="text-[0.72rem] text-muted-foreground">
              {ko
                ? '권한은 Hermes가 아니라 실제로 Mac을 조작하는 CuaDriver(com.trycua.driver)에 부여됩니다.'
                : "Grants attach to CuaDriver's own identity (com.trycua.driver), not Hermes — so the dialog is attributed to the process that drives your Mac."}
            </p>
          ) : (
            <p className="text-[0.72rem] text-muted-foreground">{(ko ? PLATFORM_NOTE_KO : PLATFORM_NOTE)[status.platform] ?? ''}</p>
          )}
          {status.version && <p className="text-[0.68rem] text-muted-foreground/80">{status.version}</p>}
        </div>
        <Button onClick={() => void refresh()} size="sm" variant="text">
          <RefreshCw className="size-3.5" />
          {ko ? '다시 확인' : 'Recheck'}
        </Button>
      </div>

      {status.can_grant ? (
        <>
          <PermissionRow
            granted={status.accessibility}
            hint={ko ? 'cua-driver가 클릭과 키 입력을 보내고 손쉬운 사용 정보를 읽을 수 있도록 허용합니다.' : 'Lets cua-driver post clicks, keystrokes, and read the accessibility tree.'}
            label={t.settings.computerUse.accessibility}
          />
          <PermissionRow
            granted={status.screen_recording}
            hint={ko ? 'cua-driver가 앱 창의 스크린샷을 찍을 수 있도록 허용합니다.' : 'Lets cua-driver capture screenshots of app windows.'}
            label={t.settings.computerUse.screenRecording}
          />
        </>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background/55 p-2.5">
          <span className="text-sm font-medium">{t.settings.computerUse.driverHealth}</span>
          <Pill tone={tone(status.ready)}>
            <GrantIcon granted={status.ready} />
            {status.ready === true ? (ko ? '준비됨' : 'Ready') : status.ready === false ? (ko ? '준비 안 됨' : 'Not ready') : (ko ? '알 수 없음' : 'Unknown')}
          </Pill>
        </div>
      )}

      {failingChecks.map(c => (
        <p className="px-1 text-[0.7rem] text-muted-foreground" key={c.label}>
          <AlertTriangle className="mr-1 inline size-3" />
          {c.label}: {c.message}
        </p>
      ))}

      {status.error && (
        <p className="px-1 text-[0.7rem] text-muted-foreground">
          <AlertTriangle className="mr-1 inline size-3" />
          {status.error}
        </p>
      )}

      {status.ready ? (
        <div className="flex items-center gap-1.5 px-1 text-xs text-muted-foreground">
          <Check className="size-3.5" />
          {ko ? '컴퓨터 사용 기능을 사용할 수 있습니다. 에이전트에게 앱 화면 캡처나 메뉴 클릭을 요청해 보세요.' : 'Computer Use is ready. Ask the agent to capture an app and click around.'}
        </div>
      ) : (
        status.can_grant && (
          <Button disabled={granting} onClick={() => void grant()} size="sm">
            {granting ? <Loader2 className="size-3.5 animate-spin" /> : <ExternalLink className="size-3.5" />}
            {granting ? (ko ? '허용 대기 중…' : 'Waiting for approval…') : (ko ? '권한 허용' : 'Grant permissions')}
          </Button>
        )
      )}
    </div>
  )
}
