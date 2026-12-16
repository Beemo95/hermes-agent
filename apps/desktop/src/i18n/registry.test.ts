import { afterEach, describe, expect, it } from 'vitest'

import { TRANSLATIONS } from './catalog'
import { bundledKoreanMessages } from './korean-catalog'
import {
  isLocale,
  isSupportedLocaleValue,
  languageOptions,
  localeConfigValue,
  localeMeta,
  normalizeLocale
} from './languages'
import {
  $appLocaleVersion,
  isRegisteredLocale,
  registerAppLocale,
  replaceAppLocaleSource,
  resetAppLocaleRegistry,
  resolveTranslations,
  unregisterAppLocaleSource
} from './registry'
import { translateNow } from './runtime'

afterEach(() => {
  resetAppLocaleRegistry()
})

describe('registerAppLocale', () => {
  it('layers a partial pack over English for a new language and falls back per key', () => {
    registerAppLocale('pl', {
      endonym: 'Polski',
      translations: { common: { save: 'Zapisz' } }
    })

    const pl = resolveTranslations('pl')

    expect(pl.common.save).toBe('Zapisz')
    expect(pl.common.cancel).toBe(TRANSLATIONS.en.common.cancel)
    expect(pl.language.label).toBe(TRANSLATIONS.en.language.label)
  })

  it('wraps a pack string over a function-valued English entry into a positional formatter', () => {
    registerAppLocale('pl', {
      translations: {
        'connectorsPage.searchPlaceholder': '{0} wyników',
        'connectorsPage.card.fact.toolsSomeOn': '{1} z {0} narzędzi'
      }
    })

    const pl = resolveTranslations('pl')

    expect(pl.connectorsPage.searchPlaceholder(3)).toBe('3 wyników')
    expect(pl.connectorsPage.card.fact.toolsSomeOn(10, 4)).toBe('4 z 10 narzędzi')
    expect(typeof pl.connectorsPage.card.fact.toolsSomeOn).toBe('function')
  })

  it('keeps dotted leaf keys (keybinds.actions) addressable from a flat pack', () => {
    registerAppLocale('pl', { translations: { 'keybinds.actions.session.new': 'Nowa sesja' } })

    const actions = resolveTranslations('pl').keybinds.actions

    expect(actions['session.new']).toBe('Nowa sesja')
    expect(actions['nav.settings']).toBe(TRANSLATIONS.en.keybinds.actions['nav.settings'])
  })

  it('layers a pack over the bundled catalog for a bundled id, not over English', () => {
    registerAppLocale('de', { translations: { common: { save: 'Sichern' } } }, 'backend')

    const de = resolveTranslations('de')

    expect(de.common.save).toBe('Sichern')
    expect(de.common.cancel).toBe(TRANSLATIONS.de.common.cancel)
    expect(de.common.cancel).not.toBe(TRANSLATIONS.en.common.cancel)
  })

  it('lets a later source win per key and drops exactly its own layer on dispose', () => {
    const disposeBackend = registerAppLocale(
      'pl',
      { translations: { common: { save: 'Zapisz', cancel: 'Anuluj' } } },
      'backend'
    )

    const disposePlugin = registerAppLocale(
      'pl',
      { translations: { common: { save: 'Zachowaj' } } },
      'plugin:hermes-lang-pl'
    )

    expect(resolveTranslations('pl').common.save).toBe('Zachowaj')
    expect(resolveTranslations('pl').common.cancel).toBe('Anuluj')

    disposePlugin()
    expect(resolveTranslations('pl').common.save).toBe('Zapisz')
    expect(isRegisteredLocale('pl')).toBe(true)

    disposeBackend()
    expect(isRegisteredLocale('pl')).toBe(false)
    expect(resolveTranslations('pl').common.save).toBe(TRANSLATIONS.en.common.save)
  })

  it('bumps the version on every change so translators re-resolve, and memoizes between', () => {
    const before = $appLocaleVersion.get()
    const dispose = registerAppLocale('pl', { translations: { common: { save: 'Zapisz' } } })

    expect($appLocaleVersion.get()).toBe(before + 1)
    expect(resolveTranslations('pl')).toBe(resolveTranslations('pl'))

    dispose()
    expect($appLocaleVersion.get()).toBe(before + 2)
  })

  it('normalizes ids like the backend and ignores an empty id', () => {
    registerAppLocale(' PT_br ', { endonym: 'Português (Brasil)' })
    registerAppLocale('', { endonym: 'nothing' })

    expect(isRegisteredLocale('pt-br')).toBe(true)
    expect(languageOptions().map(option => option.id)).not.toContain('')
  })

  it('replaces one source atomically and unregisters a whole source', () => {
    replaceAppLocaleSource('backend', [
      { id: 'pl', endonym: 'Polski' },
      { id: 'pt-br', endonym: 'Português (Brasil)' }
    ])
    registerAppLocale('pl', { translations: { common: { save: 'Zachowaj' } } }, 'plugin:x')

    const before = $appLocaleVersion.get()
    replaceAppLocaleSource('backend', [{ id: 'uk', endonym: 'Українська' }])

    expect($appLocaleVersion.get()).toBe(before + 1)
    expect(isRegisteredLocale('pt-br')).toBe(false)
    expect(isRegisteredLocale('uk')).toBe(true)
    // The plugin's layer for pl survives the backend swap.
    expect(isRegisteredLocale('pl')).toBe(true)

    unregisterAppLocaleSource('plugin:x')
    expect(isRegisteredLocale('pl')).toBe(false)
  })

  it('leaves the version alone when a swap re-registers what the source holds', () => {
    const pack = [{ id: 'ko', endonym: '한국어', translations: { 'common.save': '저장' } }]
    replaceAppLocaleSource('backend', pack)

    const before = $appLocaleVersion.get()
    replaceAppLocaleSource('backend', structuredClone(pack))
    expect($appLocaleVersion.get()).toBe(before)

    // A later layer now wins for ko: re-registering moves the backend back on top.
    registerAppLocale('ko', { translations: { common: { save: 'x' } } }, 'plugin:y')
    replaceAppLocaleSource('backend', structuredClone(pack))
    expect($appLocaleVersion.get()).toBe(before + 2)
    expect(resolveTranslations('ko').common.save).toBe('저장')

    replaceAppLocaleSource('backend', [{ id: 'ko', endonym: '한국어', translations: { 'common.save': '保存' } }])
    expect($appLocaleVersion.get()).toBe(before + 3)
  })
})

describe('languages + registry', () => {
  it('accepts a registered id as a locale and its config value, still mapping aliases first', () => {
    expect(isLocale('pl')).toBe(false)
    expect(normalizeLocale('pl')).toBe('en')
    expect(localeConfigValue('pl')).toBe('en')

    registerAppLocale('pl', { endonym: 'Polski' })

    expect(isLocale('pl')).toBe(true)
    expect(isSupportedLocaleValue('PL')).toBe(true)
    expect(normalizeLocale('pl_PL')).toBe('en')
    expect(normalizeLocale('PL')).toBe('pl')
    expect(localeConfigValue('pl')).toBe('pl')
    expect(normalizeLocale('zh-TW')).toBe('zh-hant')
  })

  it('lists bundled then registered languages by endonym, with registry rtl and source', () => {
    registerAppLocale('pl', { endonym: 'Polski', englishName: 'Polish' }, 'backend')
    registerAppLocale('he', { endonym: 'עברית', rtl: true }, 'plugin:hermes-lang-he')

    const options = languageOptions()
    const ids = options.map(option => option.id)

    expect(ids.slice(0, 9)).toEqual(Object.keys(TRANSLATIONS))
    expect(ids.slice(9)).toEqual(['he', 'pl'])
    expect(options.find(option => option.id === 'pl')).toMatchObject({
      endonym: 'Polski',
      englishName: 'Polish',
      rtl: false,
      source: 'backend'
    })
    expect(options.find(option => option.id === 'he')).toMatchObject({ rtl: true, source: 'plugin:hermes-lang-he' })
    expect(options.find(option => option.id === 'ar')?.rtl).toBe(true)
    expect(localeMeta('xx').endonym).toBe('xx')
  })
})

describe('translateNow', () => {
  it('reads registered packs for the runtime locale', () => {
    registerAppLocale('en', { translations: { common: { save: 'Keep' } } }, 'backend')

    expect(translateNow('common.save')).toBe('Keep')
    expect(translateNow('connectorsPage.searchPlaceholder', 2)).toBe(
      TRANSLATIONS.en.connectorsPage.searchPlaceholder(2)
    )
  })
})

// Conditional Korean copy must work both with and without optional arguments.
describe('Korean profile wording by shell', () => {
  it('uses Classic profile names and redesign agent names with the same IDs after switching shells', () => {
    registerAppLocale('ko', { translations: bundledKoreanMessages() })
    const classic = resolveTranslations('ko', 'classic')
    const redesign = resolveTranslations('ko', 'redesign')
    expect(classic.skills.openAgentSettings).toBe('프로필 설정')
    expect(redesign.skills.openAgentSettings).toBe('에이전트 설정')
    expect(classic.desktop.profileStatus('BMO')).toContain('/profile <name>')
    expect(redesign.desktop.profileStatus('BMO')).toContain('/profile <name>')
    expect(classic.desktop.profileStatus('BMO')).toContain('프로필: BMO')
    expect(redesign.desktop.profileStatus('BMO')).toContain('에이전트: BMO')
    expect(classic.assistant.catalogInstall.targetProfile('DEX')).toBe('DEX 프로필에 설치')
    expect(redesign.assistant.catalogInstall.targetProfile('DEX')).toBe('DEX 에이전트에 설치')
    for (const index of Array.from({ length: 18 }, (_, i) => i + 1)) {
      const key = `profile.switch.${index}` as keyof typeof classic.keybinds.actions
      expect(classic.keybinds.actions[key]).toBe(`${index}번 프로필로 전환`)
      expect(redesign.keybinds.actions[key]).toBe(`${index}번 에이전트로 전환`)
    }
  })

  it('does not rewrite a custom profile or plugin label', () => {
    registerAppLocale('ko', { translations: bundledKoreanMessages() })
    registerAppLocale('ko', { translations: { 'skills.openAgentSettings': '우리 팀 작업 공간' } }, 'plugin:test')
    expect(resolveTranslations('ko', 'classic').skills.openAgentSettings).toBe('우리 팀 작업 공간')
    expect(resolveTranslations('ko', 'redesign').skills.openAgentSettings).toBe('우리 팀 작업 공간')
  })
})

describe('Korean conditional translations', () => {
  it.each(['classic', 'redesign'] as const)('preserves branches in %s', shell => {
    const ko = resolveTranslations('ko', shell)
    expect(ko.notifications.errors.errorPage(null)).toBe('서버에서 오류를 반환했습니다. 다시 시도하세요.')
    expect(ko.notifications.errors.errorPage(503)).toBe('서버에서 오류를 반환했습니다 (503). 다시 시도하세요.')
    expect(ko.settings.gateway.connectedTo('url')).toBe('Hermes에 연결됨: url')
    expect(ko.settings.gateway.connectedTo('url', '1.0.0')).toBe('Hermes에 연결됨: url · Hermes 1.0.0')
    expect(ko.updates.wait.pillHint(0)).toBe('대기 중')
    expect(ko.updates.wait.pillHint(1)).toBe('대기 중 · 작업 1개')
    expect(ko.settings.localModels.downloadEtaHours(1, 0)).toBe('1시간')
    expect(ko.settings.localModels.downloadEtaHours(1, 30)).toBe('1시간 30분')
    expect(ko.onboarding.cliSignIn.stateRateLimited('')).toBe('요금제 한도 도달')
    expect(ko.onboarding.cliSignIn.stateRateLimited('09:30')).toBe('요금제 한도 도달 · 09:30부터 사용 가능')
    expect(ko.skills.plugins.updateAllDone(0, 0, 0)).toBe('업데이트할 플러그인이 없습니다.')
    expect(ko.skills.plugins.updateAllDone(1, 0, 0)).toBe('플러그인 1개를 업데이트했습니다.')
    expect(ko.skills.plugins.updateAllDone(0, 2, 0)).toBe('플러그인: 2개 검토 필요')
    expect(ko.skills.plugins.updateAllDone(0, 0, 3)).toBe('플러그인: 3개 업데이트 실패')
    expect(ko.skills.plugins.updateAllDone(1, 2, 3)).toBe('플러그인: 1개 업데이트 완료 · 2개 검토 필요 · 3개 업데이트 실패')
    const title = ko.assistant.thread.errorCodes.upstream_rate_limit.title
    expect(typeof title).toBe('function')
    if (typeof title === 'function') {
      expect(title('Provider', '')).toBe('이 모델에 요청이 몰리고 있습니다')
      expect(title('Provider', 'Qwen')).toBe('Qwen에 요청이 몰리고 있습니다')
    }
  })
})

describe('Korean structured and branch-sensitive copy', () => {
  it.each(['classic', 'redesign'] as const)('preserves values and branches in %s', shell => {
    const ko = resolveTranslations('ko', shell)
    expect(ko.composer.voiceAccessNextSubscription('ChatGPT')).toBe('다음 통화: ChatGPT 요금제')
    expect(ko.composer.voiceAccessNous(true)).toContain('사용 가능')
    expect(ko.composer.voiceAccessNous(false)).toContain('사용 불가')
    const fallback = (fromKey: boolean) => ko.notifications.voice.authFallbackToNous('GPT-Live', 'ChatGPT', 'OpenAI', fromKey)
    expect(fallback(true)).toMatch(/OpenAI API 키.*GPT-Live.*Nous 크레딧.*초당/)
    expect(fallback(false)).toMatch(/ChatGPT 요금제.*GPT-Live.*Nous 크레딧.*초당/)
    expect(ko.catalog.results(1234)).toBe('결과 1,234개')
    expect(ko.promptNotices.desktopCommands.restored('')).toBe('체크포인트를 복원했습니다.')
    expect(ko.promptNotices.desktopCommands.restored('abc')).toBe('체크포인트 abc를 복원했습니다.')
    expect(ko.settings.plugins.installModal.reviewedPin('')).toBe('검토된 고정 버전')
    expect(ko.settings.plugins.installModal.reviewedPin('abc')).toBe('검토된 고정 버전 abc')
    expect(ko.settings.plugins.installModal.serverNotConnected('S', '')).toBe('MCP 서버 S에 연결되지 않았습니다.')
    expect(ko.settings.plugins.installModal.serverNotConnected('S', 'AUTH')).toContain('AUTH')
    expect(ko.settings.sessions.defaultDirUpdated('')).toBe('기본 프로젝트 폴더를 변경했습니다. 새 채팅부터 적용됩니다.')
    expect(ko.settings.sessions.defaultDirUpdated('Ctrl+N')).toBe('기본 프로젝트 폴더를 변경했습니다. 새 채팅(Ctrl+N)부터 적용됩니다.')
    expect(ko.install.testSucceeded('url')).toBe('연결 성공: url.')
    expect(ko.install.testSucceeded('url', 'v1')).toContain('v1')
    expect(ko.assistant.thread.errorSwitchToModel('Qwen', '')).toBe('모델 전환: Qwen')
    expect(ko.assistant.thread.errorSwitchToModel('Qwen', '무료')).toBe('모델 전환: Qwen (무료)')
    expect(ko.connectorsPage.tools.conflictBody(0, 0)).not.toContain('0개')
    expect(ko.connectorsPage.tools.conflictBody(1, 0)).toContain('도구 1개가 꺼졌습니다.')
    expect(ko.connectorsPage.tools.conflictBody(0, 2)).toContain('도구 2개가 켜진 상태')
    expect(ko.connectorsPage.tools.conflictBody(1, 2)).toContain('도구 2개가 켜진 상태')
    const codes = ko.assistant.thread.errorCodes
    for (const code of ['upstream_rate_limit', 'context_overflow', 'model_not_found', 'provider_policy_blocked', 'data_policy_denied', 'truncated'] as const) {
      const body = codes[code].body
      if (typeof body === 'function' && code !== 'provider_policy_blocked') {
        expect(body('Provider', '')).toContain('이 모델')
        expect(body('Provider', 'Qwen')).toContain('Qwen')
      }
      const title = codes[code].title
      if (typeof title === 'function') {
        expect(title('Provider', '')).toContain('이 모델')
        expect(title('Provider', 'Qwen')).toContain('Qwen')
      }
    }
    expect(ko.commandCenter.pets.toggleFailed(true)).toBe('펫을 켜지 못했습니다.')
    expect(ko.commandCenter.pets.toggleFailed(false)).toBe('펫을 끄지 못했습니다.')
    expect(ko.desktop.yoloSystem(true)).toBe('이 세션의 YOLO 모드: 켜짐')
    expect(ko.desktop.yoloSystem(false)).toBe('이 세션의 YOLO 모드: 꺼짐')
    expect(ko.settings.model.moaReferenceToggle(true, 2)).toBe('참조 2 비활성화')
    expect(ko.settings.model.moaReferenceToggle(false, 2)).toBe('참조 2 활성화')
    expect(ko.sidebar.projects.toggle('P', true)).toBe('P 세션 표시')
    expect(ko.sidebar.projects.toggle('P', false)).toBe('P 세션 숨기기')
    expect(ko.skills.toggleToolset('web', true)).toBe('web 도구 세트 켜기')
    expect(ko.skills.toggleToolset('web', false)).toBe('web 도구 세트 끄기')
    expect(ko.ui.sidebar.toggle(true)).toBe('사이드바 표시')
    expect(ko.ui.sidebar.toggle(false)).toBe('사이드바 숨기기')
    expect(ko.webhooks.toggleFailed('X', true)).toBe('“X” 켜기 실패')
    expect(ko.webhooks.toggleFailed('X', false)).toBe('“X” 끄기 실패')
    expect(ko.freePlanLimit.body(null)).toContain('$20')
    expect(ko.freePlanLimit.body(null)).not.toContain('초기화')
    expect(ko.freePlanLimit.body('12:00')).toContain('12:00')
    expect(ko.freePlanLimit.status(null)).toBe('무료 사용량 한도 도달')
    expect(ko.freePlanLimit.status('12:00')).toBe('무료 사용량 한도 도달 · 12:00에 초기화')
    expect(ko.settings.billing.charge.added('')).toBe('크레딧을 충전했습니다.')
    expect(ko.settings.billing.charge.added('20')).toBe('$20 충전 완료.')
    expect(ko.settings.billing.errors.rateLimited.message(0)).not.toContain('분 후')
    expect(ko.settings.billing.errors.rateLimited.message(3)).toContain('3분 후')
    expect(ko.settings.billing.errors.stripeUnavailable.message(0)).toContain('잠시 후')
    expect(ko.settings.billing.errors.stripeUnavailable.message(4)).toContain('4분 후')
    expect(ko.settings.billing.plan.effectScheduled('Pro', '12:00', '')).not.toContain('변경량')
    expect(ko.settings.billing.plan.effectScheduled('Pro', '12:00', '+20')).toContain('+20')
    expect(ko.shell.modelMenu.limitedTip('P', null)).not.toContain('null')
    expect(ko.shell.modelMenu.limitedTip('P', '12:00')).toContain('12:00')
    expect(ko.shell.modelMenu.priceTitle('$1', '$2', '')).not.toContain('캐시 읽기')
    expect(ko.shell.modelMenu.priceTitle('$1', '$2', '$0.5')).toContain('캐시 읽기 $0.5/백만 토큰')
    expect(ko.shell.modelMenu.usageLeft(0, null)).toBe('0% 남음')
    expect(ko.shell.modelMenu.usageLeft(50, '12:00')).toContain('12:00')
    expect(ko.shell.modelMenu.usageWindow('5시간', 75, null)).toBe('5시간: 75% 남음')
    expect(ko.shell.modelMenu.usageWindow('5시간', 75, '12:00')).toContain('12:00')
    expect(ko.shell.statusbar.planUsageTitle('50%', '')).not.toContain('초기화')
    expect(ko.shell.statusbar.planUsageTitle('50%', '2시간')).toContain('2시간 후 초기화')
    expect(ko.messaging.waitingSince(0)).toBe('방금')
    expect(ko.messaging.waitingSince(3)).toBe('3분 전')
    expect(ko.preview.noInlineBody('')).toBe('이 파일 형식도 컨텍스트로 첨부할 수 있습니다.')
    expect(ko.preview.noInlineBody('text/plain')).toContain('text/plain')
    expect(ko.promptNotices.sessionCommands.titleSet('X', false)).toBe('세션 제목 설정: X')
    expect(ko.promptNotices.sessionCommands.titleSet('X', true)).toContain('대기열')
    expect(ko.settings.mcp.capabilitySummary(0, 0, 0)).toBe('도구 0개 활성화됨')
    expect(ko.settings.mcp.capabilitySummary(1, 2, 3)).toBe('도구 1개, 프롬프트 2개, 리소스 3개 활성화됨')
    expect(ko.settings.plugins.installModal.skillsReady(['skill'])).toBe('스킬 skill 준비 완료')
    expect(ko.settings.plugins.installModal.skillsReady(['a', 'b'])).toBe('스킬 2개 준비 완료')
    expect(ko.skills.hub.installBlockedMessage(0, false)).toContain('위험한 패턴')
    expect(ko.skills.hub.installBlockedMessage(0, false)).not.toContain('검증되지 않은')
    expect(ko.skills.hub.installBlockedMessage(2, true)).toContain('2개')
    expect(ko.skills.hub.installBlockedMessage(2, true)).toContain('검증되지 않은')
    expect(ko.skills.hub.resultCount(0, null)).toBe('결과 0개')
    expect(ko.skills.hub.resultCount(2, 0)).toBe('결과 2개 · 0ms')
    expect(ko.skills.plugins.catalogProvenance('')).toBe('Hermes 카탈로그에서 설치됨.')
    expect(ko.skills.plugins.catalogProvenance('abc')).toContain('abc')
    expect(ko.statusStack.control.gateLastExit(null)).toBe('대기 중')
    expect(ko.statusStack.control.gateLastExit(0)).toBe('종료 코드: 0')
    expect(ko.statusStack.control.gateLastExit(1)).toBe('종료 코드: 1')
    expect(ko.settings.plugins.installModal.partialInstall('')).not.toContain('커밋')
    expect(ko.settings.plugins.installModal.partialInstall('abc')).toContain('커밋 abc')
    expect(ko.settings.plugins.installModal.sourceMoved('')).toContain('읽는 중')
    expect(ko.settings.plugins.installModal.sourceMoved('abc')).toContain('커밋 abc')
    expect(ko.cron.control.lastCancelled('')).toBe('마지막 실행이 취소되었습니다.')
    expect(ko.cron.control.lastCancelled('사용자 요청')).toBe('마지막 실행이 취소되었습니다: 사용자 요청')
    expect(ko.sidebar.projects.branchOff()).toEqual({ before: '', after: '에서 분기' })
    expect(ko.settings.backup.replaces).toHaveLength(7)
    expect(ko.settings.backup.keeps).toHaveLength(4)
    expect(ko.composer.newSessionPlaceholders).toHaveLength(7)
    expect(ko.composer.followUpPlaceholders).toHaveLength(7)
    expect(ko.composer.portalPlaceholders).toHaveLength(3)
    for (const render of ko.composer.portalPlaceholders) expect(render('BMO')).toContain('BMO')
  })
})
