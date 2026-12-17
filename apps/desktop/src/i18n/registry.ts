/**
 * App-locale registry — the runtime half of the desktop catalog. `TRANSLATIONS`
 * is what ships in the binary; this registry layers languages that arrive
 * later: a plugin's `host.i18n.registerAppLocale` / `ctx.i18n.registerAppLocale`
 * (source `plugin:<id>`), and the backend's `.desktop.yaml` language packs
 * delivered over `i18n.catalog` (source `backend`). Every registration is
 * PARTIAL: it merges over the bundled catalog for that id (or English for a
 * new language) via `mergeTranslations`; a pack string sitting where English
 * has a function is wrapped into a positional `{0}`/`{1}` formatter.
 *
 * Resolution order for one id: bundled <id> (or en) → the redesigned shell's
 * wording overlay when this window renders that shell (`./redesign`) →
 * registrations in the order they arrived (last wins per key), so packs win
 * over both shells' wording. `$appLocaleVersion` bumps on every change so
 * React translators re-resolve; the shell is read per call from the
 * presentation leaf, so a toggle flip re-resolves without a reload. Picker
 * metadata (endonym, English name, direction) is composed with the bundled
 * table in `./languages`.
 */

import {
  adaptStringOverrides,
  type FlatMessages,
  isRecord,
  mergeTranslations,
  type TranslationOverride,
  unflattenMessages
} from '@hermes/shared/i18n'
import { atom } from 'nanostores'

import { portalPresentation } from '@/store/shell-presentation'

import { isBundledLocale, TRANSLATIONS } from './catalog'
import { redesignKoreanProfileWording } from './korean-catalog'
import { redesignCatalog } from './redesign'
import type { Locale, Translations } from './types'

/** Who registered a language: the backend's pack layer, a plugin, or app code. */
export type AppLocaleSource = 'app' | 'backend' | `plugin:${string}`

export interface AppLocaleRegistration {
  /** Native name shown in the switcher (`Polski`). Falls back to the shared
   *  endonym table, then the id. */
  endonym?: string
  /** Search-only English name (`Polish`) so an English speaker can find it. */
  englishName?: string
  /** Right-to-left script — drives `<html dir>`. */
  rtl?: boolean
  /** The strings. Either a nested partial of `Translations` (TypeScript
   *  plugins) or a flat `{ "common.save": "Zapisz" }` map (YAML packs).
   *  Missing keys fall back to the bundled catalog, then English. */
  translations?: FlatMessages | Record<string, unknown> | TranslationOverride<Translations>
}

/** What one source said about a language, minus the strings. */
export interface RegisteredLocaleMeta {
  endonym?: string
  englishName?: string
  rtl?: boolean
  source: AppLocaleSource
}

interface Entry extends RegisteredLocaleMeta {
  id: Locale
  /** Nested, already unflattened; adapted against the base at resolve time. */
  translations?: Record<string, unknown>
  koreanRedesignWording?: Record<string, unknown>
}

/** Which shell's wording a catalog is in. Classic is the base catalog verbatim. */
export type ShellWording = 'classic' | 'redesign'

const entries = new Map<Locale, Entry[]>()
const resolved = new Map<string, { version: number; value: Translations }>()

/** Bumps whenever a language is registered or dropped. Translators key on it. */
export const $appLocaleVersion = atom(0)

const bump = () => {
  resolved.clear()
  $appLocaleVersion.set($appLocaleVersion.get() + 1)
}

/** Lowercase, `_` → `-`, trimmed — the same identity the backend uses. */
export function normalizeLocaleId(id: string): string {
  return id.trim().toLowerCase().replace(/_/g, '-')
}

// Korean translations whose return value depends on arguments stay as functions.
// The flat YAML pack intentionally omits these keys so it cannot overwrite them.
const koreanBaseCatalog: Translations = mergeTranslations<Translations>(TRANSLATIONS.en, {
  onboarding: {
    cliSignIn: {
      stateRateLimited: time => (time ? `요금제 한도 도달 · ${time}부터 사용 가능` : '요금제 한도 도달')
    }
  },
  notifications: {
    voice: {
      authFallbackToNous: (engine, account, vendor, fromKey) =>
        `${fromKey ? `${vendor} API 키` : `${account} 요금제`}로는 이번 ${engine} 통화를 시작할 수 없어 Nous 크레딧으로 연결합니다. 초당 요금이 부과됩니다.`,
      subscriptionRefused: (engine, account, vendor, hasKey) =>
        `${engine}을(를) ${account} 요금제로 시작할 수 없습니다. 음성 사용량을 모두 소진했거나 요금제에 음성이 포함되어 있지 않습니다. ` +
        (hasKey ? `계속 이용하려면 ${vendor} API 키로 전환하세요.` : `계속 이용하려면 ${vendor} API 키를 추가하세요.`)
    },
    errors: {
      errorPage: status => `서버에서 오류를 반환했습니다${status === null ? '' : ` (${status})`}. 다시 시도하세요.`
    }
  },
  settings: {
    plugins: {
      installModal: {
        sourceMoved: sha =>
          sha
            ? `검토 이후 저장소가 변경되었습니다. 설치하기 전에 새 버전(커밋 ${sha})을 검토하세요.`
            : '검토 이후 저장소가 변경되었습니다. 새 버전을 읽는 중…',
        partialInstall: sha =>
          `이 플러그인은 일부만 설치되었습니다. 에이전트 구성 요소${sha ? ` (커밋 ${sha})` : ''}는 설치되었지만, 검토 이후 저장소가 변경되어 Desktop 구성 요소는 설치하지 못했습니다. 표시된 버전으로 두 구성 요소를 모두 교체하려면 고급 설정에서 강제 재설치를 켜세요. 에이전트 구성 요소만 유지하려면 취소하세요.`,
        skillsReady: names => (names.length === 1 ? `스킬 ${names[0]} 준비 완료` : `스킬 ${names.length}개 준비 완료`),
        reviewedPin: sha => `검토된 고정 버전${sha ? ` ${sha}` : ''}`,
        serverNotConnected: (server, reason) => `MCP 서버 ${server}에 연결되지 않았습니다${reason ? `: ${reason}` : '.'}`
      }
    },
    backup: {
      replaces: ['메모리', '페르소나', '스킬', '대화', '예약 작업', '설정', 'API 키 및 로그인 정보'],
      keeps: ['기존 Nous Portal 로그인', '기존 모델 및 제공업체', 'Hermes Cloud 도구', '기존 스케줄러 설정']
    },
    model: {
      moaReferenceToggle: (enabled, index) => `참조 ${index} ${enabled ? '비활성화' : '활성화'}`
    },
    mcp: {
      capabilitySummary: (tools, prompts, resources) =>
        [`도구 ${tools}개`, ...(prompts ? [`프롬프트 ${prompts}개`] : []), ...(resources ? [`리소스 ${resources}개`] : [])].join(', ') + ' 활성화됨'
    },
    billing: {
      charge: {
        added: amount => (amount ? `$${amount} 충전 완료.` : '크레딧을 충전했습니다.')
      },
      plan: {
        effectScheduled: (targetName, effectiveAt, creditsDelta) =>
          `${targetName}(으)로 변경 — ${effectiveAt}부터 적용됩니다. 지금은 결제되지 않으며 적용 시점까지 현재 요금제가 유지됩니다.${creditsDelta ? ` 월간 크레딧 변경량: ${creditsDelta}.` : ''}`
      },
      errors: {
        rateLimited: {
          message: mins =>
            mins > 0
              ? `🟡 현재 충전 요청이 너무 많습니다(약 ${mins}분 후 다시 시도하세요). 결제 실패는 아닙니다.`
              : '🟡 현재 충전 요청이 너무 많습니다. 결제 실패는 아닙니다.'
        },
        stripeUnavailable: {
          message: mins => (mins > 0 ? `Stripe에 문제가 발생했습니다. 약 ${mins}분 후 다시 시도하세요.` : 'Stripe에 문제가 발생했습니다. 잠시 후 다시 시도하세요.')
        }
      }
    },
    gateway: {
      connectedTo: (baseUrl, version) => `Hermes에 연결됨: ${baseUrl}${version ? ` · Hermes ${version}` : ''}`
    },
    sessions: {
      defaultDirUpdated: shortcut => `기본 프로젝트 폴더를 변경했습니다. 새 채팅${shortcut ? `(${shortcut})` : ''}부터 적용됩니다.`
    },
    localModels: {
      downloadEtaHours: (hours, minutes) => `${hours}시간${minutes ? ` ${minutes}분` : ''}`
    }
  },
  install: {
    testSucceeded: (baseUrl, version) => `연결 성공: ${baseUrl}${version ? ` (${version})` : ''}.`
  },
  assistant: {
    thread: {
      waitingForModel: model => `${model} 응답 대기 중`,
      waitingFirstToken: model => `${model}의 첫 토큰 대기 중`,
      waitingSlowModel: model => `${model} 응답이 평소보다 늦어지고 있습니다`,
      continuingWithModel: model => `${model}(으)로 응답을 이어가는 중`,
      errorSwitchToModel: (model, note) => `모델 전환: ${model}${note ? ` (${note})` : ''}`,
      errorCodes: {
        upstream_rate_limit: {
          title: (_provider, model) => `${model || '이 모델'}에 요청이 몰리고 있습니다`,
          body: (provider, model) => `${model || '이 모델'}의 요청은 계정의 사용량 한도가 아니라 ${provider}의 상위 서비스에서 제한되고 있습니다. 잠시 후 다시 시도하세요.`
        },
        context_overflow: {
          body: (_provider, model) => `${model || '이 모델'}의 컨텍스트 한도를 초과했습니다. 계속하려면 대화를 압축하세요.`
        },
        model_not_found: {
          title: (_provider, model) => `${model || '이 모델'} 사용 불가`,
          body: (provider, model) => `${model || '이 모델'}은(는) 현재 ${provider} 계정에서 사용할 수 없습니다. 다른 모델을 선택하세요.`
        },
        provider_policy_blocked: {
          title: (provider, model) => `${model || '이 모델'} 사용이 ${provider} 설정에 의해 차단되었습니다`
        },
        data_policy_denied: {
          body: (provider, model) => `이 채팅에는 연결된 앱의 결과가 포함되어 있습니다. ${provider}의 ${model || '이 모델'}이(가) 데이터를 학습에 사용할 수 있어 Hermes가 해당 데이터를 전송하지 않았습니다. 데이터를 학습에 사용하지 않는 모델을 선택하거나 새 채팅을 시작하세요.`
        },
        truncated: {
          body: (_provider, model) => `${model || '이 모델'}의 응답이 도중에 중단되었습니다. 계속 진행하면 중단된 부분부터 이어갈 수 있습니다.`
        }
      }
    }
  },
  updates: {
    wait: {
      pillHint: count => (count > 0 ? `대기 중 · 작업 ${count}개` : '대기 중')
    }
  },
  connectorsPage: {
    tools: {
      conflictBody: (theyOff, theyOn) => {
        const changes = [
          theyOff > 0 ? `켜 둔 도구 ${theyOff}개가 꺼졌습니다.` : '',
          theyOn > 0 ? `꺼 둔 도구 ${theyOn}개가 켜진 상태로 남아 있습니다.` : ''
        ].filter(Boolean)

        return [...changes, '수정 내용은 화면에 유지되며 저장되지 않았습니다.'].join(' ')
      }
    }
  },
  skills: {
    toggleToolset: (label, enabled) => `${label} 도구 세트 ${enabled ? '켜기' : '끄기'}`,
    hub: {
      resultCount: (count, ms) => `결과 ${count}개${ms !== null ? ` · ${ms}ms` : ''}`,
      installBlockedMessage: (findings, unverified) =>
        `보안 검사에서 ${findings > 0 ? `검토가 필요한 항목이 ${findings}개` : '검토가 필요한 위험한 패턴이'} 발견되었습니다.${unverified ? ' 또한 검증되지 않은 출처의 스킬입니다.' : ''} 작성자를 신뢰할지 결정하기 전에 검사 결과를 확인하세요.`
    },
    plugins: {
      catalogProvenance: sha => `Hermes 카탈로그에서 설치됨${sha ? `(고정 버전 ${sha})` : ''}.`,
      updateAllDone: (updated, review, failed) => {
        if (!review && !failed) {
          return updated ? `플러그인 ${updated}개를 업데이트했습니다.` : '업데이트할 플러그인이 없습니다.'
        }

        const results = [
          updated ? `${updated}개 업데이트 완료` : '',
          review ? `${review}개 검토 필요` : '',
          failed ? `${failed}개 업데이트 실패` : ''
        ]

        return `플러그인: ${results.filter(Boolean).join(' · ')}`
      }
    }
  },
  catalog: {
    results: count => `결과 ${count.toLocaleString('ko-KR')}개`
  },
  commandCenter: {
    pets: {
      toggleFailed: enabled => `펫을 ${enabled ? '켜지' : '끄지'} 못했습니다.`
    }
  },
  desktop: {
    yoloSystem: active => `이 세션의 YOLO 모드: ${active ? '켜짐' : '꺼짐'}`
  },
  sidebar: {
    projects: {
      toggle: (label, open) => `${label} 세션 ${open ? '표시' : '숨기기'}`,
      branchOff: () => ({ before: '', after: '에서 분기' })
    }
  },
  ui: {
    sidebar: {
      toggle: open => `사이드바 ${open ? '표시' : '숨기기'}`
    }
  },
  webhooks: {
    toggleFailed: (name, enabled) => `“${name}” ${enabled ? '켜기' : '끄기'} 실패`
  },
  freePlanLimit: {
    body: time =>
      (time ? `무료 사용량은 ${time}에 초기화됩니다. ` : '') +
      '요금제는 월 $20부터 시작하며 모든 모델에 사용할 수 있는 기본 제공 사용량과 컴퓨터를 꺼도 계속 작동하는 클라우드 Hermes를 포함합니다.',
    status: time => `무료 사용량 한도 도달${time ? ` · ${time}에 초기화` : ''}`
  },
  shell: {
    modelMenu: {
      priceTitle: (input, output, cache) =>
        `입력 ${input}/백만 토큰 · 출력 ${output}/백만 토큰${cache ? ` · 캐시 읽기 ${cache}/백만 토큰` : ''}`,
      limitedTip: (provider, time) =>
        `${provider}의 사용량 한도에 도달했습니다. ${time ? `${time}에 초기화됩니다. ` : ''}초기화 후 사용할 모델을 미리 선택할 수 있습니다.`,
      usageLeft: (percent, time) => `${percent}% 남음${time ? ` · ${time}에 초기화` : ''}`,
      usageWindow: (label, percent, time) => `${label}: ${percent}% 남음${time ? `, ${time}에 초기화` : ''}`
    },
    statusbar: {
      planUsageTitle: (used, resetsIn) =>
        `요금제 사용량 중 ${used} 사용${resetsIn ? ` · ${resetsIn} 후 초기화` : ''} · 결제 열기`
    }
  },
  cron: {
    control: {
      lastCancelled: reason => `마지막 실행이 취소되었습니다${reason ? `: ${reason}` : '.'}`
    }
  },
  messaging: {
    waitingSince: minutes => (minutes < 1 ? '방금' : `${minutes}분 전`)
  },
  preview: {
    noInlineBody: mimeType => `${mimeType || '이 파일 형식'}도 컨텍스트로 첨부할 수 있습니다.`
  },
  promptNotices: {
    desktopCommands: {
      restored: hash => hash ? `체크포인트 ${hash}를 복원했습니다.` : '체크포인트를 복원했습니다.'
    },
    sessionCommands: {
      titleSet: (title, queued) => `세션 제목 설정: ${title}${queued ? ' (세션 초기화 중 대기열에 추가됨)' : ''}`
    }
  },
  statusStack: {
    control: {
      gateLastExit: code => (code === null ? '대기 중' : `종료 코드: ${code}`)
    }
  },
  composer: {
    voiceAccessNextSubscription: account => `다음 통화: ${account} 요금제`,
    voiceAccessNous: held => (held ? 'Nous 크레딧: 사용 가능(유료 Nous 계정)' : 'Nous 크레딧: 사용 불가(유료 계정 필요)'),
    newSessionPlaceholders: [
      '무엇을 만들까요?',
      'Hermes에게 작업을 맡겨 보세요',
      '무슨 생각을 하고 있나요?',
      '필요한 것을 설명해 주세요',
      '어떤 작업을 할까요?',
      '무엇이든 물어보세요',
      '목표부터 시작해 보세요'
    ],
    followUpPlaceholders: [
      '후속 메시지를 보내세요',
      '컨텍스트를 추가하세요',
      '요청을 구체화하세요',
      '다음은 무엇인가요?',
      '이어서 진행하세요',
      '한 단계 더 발전시켜 보세요',
      '수정하거나 계속 진행하세요'
    ],
    portalPlaceholders: [
      agent => `${agent}에게 무엇이든 물어보세요`,
      agent => `${agent}에게 작업을 맡겨 보세요`,
      agent => `${agent}와 작업을 자동화해 보세요`
    ]
  }
})

function baseCatalog(id: Locale): Translations {
  if (id === 'ko') {
    return koreanBaseCatalog
  }

  return isBundledLocale(id) ? TRANSLATIONS[id] : TRANSLATIONS.en
}

function toTree(translations: AppLocaleRegistration['translations'], base: Translations): Record<string, unknown> {
  if (!isRecord(translations)) {
    return {}
  }

  const flat = Object.keys(translations).some(key => key.includes('.'))

  if (!flat) {
    return translations
  }

  const leaves: FlatMessages = {}

  for (const [key, value] of Object.entries(translations)) {
    if (typeof value === 'string') {
      leaves[key] = value
    }
  }

  return unflattenMessages(leaves, base)
}

function makeEntry(id: Locale, registration: AppLocaleRegistration, source: AppLocaleSource): Entry {
  const stockWording =
    id === 'ko' &&
    (source === 'app' || source === 'backend') &&
    isRecord(registration.translations)
      ? redesignKoreanProfileWording(registration.translations)
      : undefined

  return {
    id,
    source,
    endonym: registration.endonym?.trim() || undefined,
    englishName: registration.englishName?.trim() || undefined,
    rtl: registration.rtl,
    translations: registration.translations ? toTree(registration.translations, baseCatalog(id)) : undefined,
    koreanRedesignWording: stockWording ? toTree(stockWording, baseCatalog(id)) : undefined
  }
}

/**
 * Register (or replace) a language for one source. Returns a disposer that
 * drops exactly this registration; other sources' entries for the same id
 * stay. An empty id is a no-op. Registering does NOT change the active
 * locale — that stays with `display.language`.
 */
export function registerAppLocale(
  rawId: string,
  registration: AppLocaleRegistration,
  source: AppLocaleSource = 'app'
): () => void {
  const id = normalizeLocaleId(rawId)

  if (!id) {
    return () => {}
  }

  const entry = makeEntry(id, registration, source)

  const list = (entries.get(id) ?? []).filter(existing => existing.source !== source)
  list.push(entry)
  entries.set(id, list)
  bump()

  return () => {
    const current = entries.get(id)

    if (!current) {
      return
    }

    const next = current.filter(existing => existing !== entry)

    if (next.length) {
      entries.set(id, next)
    } else {
      entries.delete(id)
    }

    bump()
  }
}

/** Drop every language one source registered (the backend layer on a profile
 *  switch, a plugin on unload). */
export function unregisterAppLocaleSource(source: AppLocaleSource): void {
  if (dropSource(source)) {
    bump()
  }
}

/** Atomically swap one source's whole set of languages — one version bump,
 *  so a refresh never paints an intermediate "no languages" state, and none
 *  when the set is what the source already holds: every agent switch re-syncs
 *  the backend layer, and a bump re-renders every translated component. */
export function replaceAppLocaleSource(
  source: AppLocaleSource,
  registrations: ReadonlyArray<{ id: string } & AppLocaleRegistration>
): void {
  const next = registrations.flatMap(({ id: rawId, ...registration }) => {
    const id = normalizeLocaleId(rawId)

    return id ? [makeEntry(id, registration, source)] : []
  })

  if (holdsExactly(source, next)) {
    return
  }

  dropSource(source)

  for (const entry of next) {
    entries.set(entry.id, [...(entries.get(entry.id) ?? []), entry])
  }

  bump()
}

// Packs are flat strings, so their JSON is their identity.
const entryIdentity = ({ endonym, englishName, id, rtl, translations }: Entry) =>
  JSON.stringify([id, endonym, englishName, rtl, translations])

/** `source` holds exactly `next`, each entry still last (winning) for its id. */
function holdsExactly(source: AppLocaleSource, next: Entry[]): boolean {
  const held = [...entries.values()].flat().filter(entry => entry.source === source)

  return (
    held.length === next.length &&
    next.every(entry => {
      const list = entries.get(entry.id)
      const winner = list?.[list.length - 1]

      return winner?.source === source && entryIdentity(winner) === entryIdentity(entry)
    })
  )
}

function dropSource(source: AppLocaleSource): boolean {
  let changed = false

  for (const [id, list] of entries) {
    const next = list.filter(entry => entry.source !== source)

    if (next.length !== list.length) {
      changed = true

      if (next.length) {
        entries.set(id, next)
      } else {
        entries.delete(id)
      }
    }
  }

  return changed
}

export function isRegisteredLocale(value: unknown): value is Locale {
  return typeof value === 'string' && entries.has(value)
}

/** Ids at least one source registered, in registration order. */
export function registeredLocaleIds(): Locale[] {
  return [...entries.keys()]
}

/** Per-source metadata for one id (registration order). */
export function registeredLocaleMeta(locale: Locale): RegisteredLocaleMeta[] {
  return (entries.get(locale) ?? []).map(({ endonym, englishName, rtl, source }) => ({
    endonym,
    englishName,
    rtl,
    source
  }))
}

/** The wording a window renders: the redesign's when it shows the portal shell (never a popped-out
 *  Browser, which always renders classic). */
export function shellWordingFor(portalShell: boolean): ShellWording {
  return portalShell ? 'redesign' : 'classic'
}

/** THIS window's wording right now, for translators outside React. */
export function currentShellWording(): ShellWording {
  return shellWordingFor(portalPresentation())
}

/** The merged catalog for `locale` in `shell`'s wording: bundled (or English),
 *  the redesign overlay when asked, then every registration layered on.
 *  Memoized per (locale, shell) and registry version. */
export function resolveTranslations(locale: Locale, shell: ShellWording = currentShellWording()): Translations {
  const version = $appLocaleVersion.get()
  const cacheKey = `${shell}:${locale}`
  const cached = resolved.get(cacheKey)

  if (cached && cached.version === version) {
    return cached.value
  }

  let value = shell === 'redesign' ? redesignCatalog(locale, baseCatalog(locale)) : baseCatalog(locale)

  for (const entry of entries.get(locale) ?? []) {
    if (entry.translations) {
      value = mergeTranslations<Translations>(
        value,
        adaptStringOverrides(value, entry.translations) as TranslationOverride<Translations>
      )
    }

    if (shell === 'redesign' && entry.koreanRedesignWording) {
      value = mergeTranslations<Translations>(
        value,
        adaptStringOverrides(value, entry.koreanRedesignWording) as TranslationOverride<Translations>
      )
    }
  }

  resolved.set(cacheKey, { version, value })

  return value
}

/** Test seam: forget every registration. */
export function resetAppLocaleRegistry(): void {
  entries.clear()
  bump()
}

/** The string trees every source registered for `locale`, in arrival order (last wins). For layers
 *  that resolve their own slice of a pack, such as the redesigned shell's copy modules. */
export function registeredTranslations(locale: string): Record<string, unknown>[] {
  return (entries.get(normalizeLocaleId(locale)) ?? []).flatMap(entry => (entry.translations ? [entry.translations] : []))
}
