import { JsonRpcGatewayError } from '@hermes/shared'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { fieldCopyForSchemaKey } from '@/app/settings/field-copy'

import { type BackendLocaleRequest, syncBackendLocalePacks } from './backend-packs'
import { TRANSLATIONS } from './catalog'
import { bundledKoreanMessages } from './korean-catalog'
import { isSupportedLocaleValue, languageOptions } from './languages'
import { isRegisteredLocale, registerAppLocale, resetAppLocaleRegistry, resolveTranslations } from './registry'

afterEach(() => {
  resetAppLocaleRegistry()
  vi.restoreAllMocks()
})

type Call = [string, Record<string, unknown>]

const backend =
  (languages: unknown, catalogs: Record<string, Record<string, string>>, calls: Call[] = []): BackendLocaleRequest =>
  async <T>(method: string, params: Record<string, unknown>) => {
    calls.push([method, params])

    if (method === 'i18n.languages') {
      return languages as T
    }

    if (method === 'i18n.catalog') {
      const lang = String(params.lang)

      return { lang, surface: params.surface, messages: catalogs[lang] ?? {} } as T
    }

    throw new JsonRpcGatewayError(`unknown method: ${method}`, { code: -32601 })
  }

describe('syncBackendLocalePacks', () => {
  it.each(['classic', 'redesign'] as const)('refreshes only exact v1.0.4 preview and telemetry defaults in %s', async shell => {
    registerAppLocale('ko', { translations: bundledKoreanMessages() })
    const sync = (pack: Record<string, string>) => syncBackendLocalePacks(backend([{ id: 'ko' }], { ko: pack }), 'ko')
    const oldStock = {
      'preview.largeBody': '{0}의 크기는 {1}입니다. Hermes는 처음 512 KB만 표시합니다.',
      'preview.truncated': '처음 512 KB를 표시합니다.',
      'sharedMetrics.collectedModels': '모델: 사용한 모델, 토큰 합계'
    }
    await sync(oldStock)
    const ko = resolveTranslations('ko', shell)
    expect(ko.preview.largeBody('report.md', '1 MB')).toMatch(/report.md.*1 MB.*시간/)
    expect(ko.preview.truncated).not.toContain('512')
    expect(ko.sharedMetrics.collectedModels).toMatch(/진입한 경로.*통계 전송 상태/)
    expect(ko.preview.reportExport.doneMessage('report.pdf', 'Exports')).toMatch(/저장 위치: Exports.*report.pdf/)
    expect(ko.settings.quickEntry.newSession).toBe('새 채팅')
    expect(ko.notifications.errors.gatewayNotConnected).toContain('연결되지 않았어요')
    expect(oldStock['preview.truncated']).toBe('처음 512 KB를 표시합니다.')

    await sync({ 'preview.truncated': '사용자 설정', 'sharedMetrics.collectedModels': '사용자 지정 안내' })
    const custom = resolveTranslations('ko', shell)
    expect(custom.preview.truncated).toBe('사용자 설정')
    expect(custom.sharedMetrics.collectedModels).toBe('사용자 지정 안내')
  })

  it.each(['classic', 'redesign'] as const)('repairs the old Korean Agents tab in %s without renaming other profiles', async shell => {
    const messages = {
      'profiles.title': '프로필',
      'profiles.count': '프로필 {0}개',
      'profiles.newProfile': '새 프로필',
      'sidebar.filter.profile': '프로필',
      'keybinds.actions.nav.profiles': '프로필 열기',
      'keybinds.categories.profiles': '프로필',
      'keybinds.actions.agents.new': '새 프로필(프로필 페이지)',
      'sidebar.profileRail': '사용자 프로필 표시줄'
    }
    const sync = (pack: Record<string, string>) => syncBackendLocalePacks(backend([{ id: 'ko' }], { ko: pack }), 'ko')

    await sync(messages)
    const ko = resolveTranslations('ko', shell)

    expect(ko.profiles.title).toBe('에이전트')
    expect(ko.profiles.count(3)).toBe('에이전트 3개')
    expect(ko.profiles.newProfile).toBe('새 에이전트')
    expect(ko.sidebar.filter.profile).toBe('에이전트')
    expect(ko.keybinds.actions['nav.profiles']).toBe('에이전트 열기')
    expect(ko.keybinds.categories.profiles).toBe('에이전트')
    expect(ko.keybinds.actions['agents.new']).toBe('새 에이전트(에이전트 페이지)')
    expect(ko.sidebar.profileRail).toBe('사용자 프로필 표시줄')
    expect(messages['profiles.title']).toBe('프로필')

    await sync({ 'profiles.title': '나의 프로필' })
    expect(resolveTranslations('ko', shell).profiles.title).toBe('나의 프로필')
  })

  it('updates only known pre-1.0.4 GPT-Live notices to include paid Nous access', async () => {
    const sync = (pack: Record<string, string>) => syncBackendLocalePacks(backend([{ id: 'ko' }], { ko: pack }), 'ko')
    await sync({
      'settings.fieldDescriptions.voice.voiceChatMode': '자동 모드에서는 GPT-Live, Grok Voice, Gemini Live 순으로 사용 가능한 첫 번째 서비스를 선택합니다. 모두 사용할 수 없으면 연쇄 방식으로 음성을 텍스트로 바꿔 Hermes에 보내고 응답을 읽어 줍니다. 실시간 음성 모델은 대화를 맡고 실제 작업은 Hermes에 위임합니다. GPT-Live는 ChatGPT 로그인 또는 OpenAI API 키(음성 서비스 분당 $0.05), Grok Voice는 SuperGrok 또는 X Premium+ 로그인이나 xAI API 키, Gemini Live는 Gemini API 키를 사용합니다. 아래에서 서비스별 계정을 선택하세요. ElevenLabs Realtime은 직접 선택해야 하며 ElevenLabs API 키와 요금제 크레딧을 사용합니다(분당 $0.08에 모델 토큰 비용 별도).',
      'settings.fieldLabels.voice.voiceChatMode': '음성 채팅 모드',
      'composer.voiceEngineLiveNeedsKey': 'GPT-Live: 로그인하거나 OpenAI API 키를 추가하세요',
      'composer.voiceEngineNotInNous': '실시간 음성은 Nous 구독이 아닌 본인의 OpenAI, xAI, Google 또는 ElevenLabs 계정으로 실행됩니다. Nous 구독으로는 음성 인식 + Hermes 음성을 사용할 수 있습니다.',
      'composer.voiceAccessDescription': '실시간 음성은 로그인한 구독 계정이나 본인의 API 키로 이용할 수 있습니다. 둘 다 설정하면 구독 계정을 먼저 사용하고, 요금제의 음성 사용량을 모두 소진하면 API 키로 전환합니다.'
    })
    const ko = resolveTranslations('ko')
    expect(fieldCopyForSchemaKey(ko.settings.fieldDescriptions, 'voice.voice_chat_mode')).toMatch(/유료 Nous.*초당 요금/)
    expect(fieldCopyForSchemaKey(ko.settings.fieldLabels, 'voice.voice_chat_mode')).toBe('통화 유형')
    expect(ko.composer.voiceEngineLiveNeedsKey).toContain('Nous 또는 ChatGPT')
    expect(ko.composer.voiceEngineNotInNous).toContain('유료 Nous')
    expect(ko.composer.voiceAccessDescription).toContain('구독 계정, API 키, Nous 크레딧 순')
    await sync({ 'composer.voiceEngineLiveNeedsKey': '사용자 지정 안내' })
    expect(resolveTranslations('ko').composer.voiceEngineLiveNeedsKey).toBe('사용자 지정 안내')
  })

  it('uses the optional Korean reset time without overwriting a custom sign-in label', async () => {
    const sync = (pack: Record<string, string>) => syncBackendLocalePacks(backend([{ id: 'ko' }], { ko: pack }), 'ko')
    await sync({
      'onboarding.cliSignIn.stateRateLimited': '요금제 한도 도달 · {0}부터 다시 사용 가능',
      'onboarding.cliSignIn.remove': '{0} 삭제',
      'settings.sessions.defaultDirTitle': '기본 프로젝트 디렉터리'
    })
    const ko = resolveTranslations('ko')
    expect(ko.onboarding.cliSignIn.stateRateLimited('')).toBe('요금제 한도 도달')
    expect(ko.onboarding.cliSignIn.stateRateLimited('09:30')).toBe('요금제 한도 도달 · 09:30부터 사용 가능')
    expect(ko.onboarding.cliSignIn.remove('Demo')).toBe('Demo 로그인 정보 제거')
    expect(ko.settings.sessions.defaultDirTitle).toBe('기본 프로젝트 폴더')
    await sync({ 'onboarding.cliSignIn.stateRateLimited': '제한됨: {0}' })
    expect(resolveTranslations('ko').onboarding.cliSignIn.stateRateLimited('09:30')).toBe('제한됨: 09:30')
  })

  it('refreshes exact former BMO corrections and keeps profile versus agent wording scoped', async () => {
    registerAppLocale('ko', { translations: bundledKoreanMessages() })
    const sync = (pack: Record<string, string>) => syncBackendLocalePacks(backend([{ id: 'ko' }], { ko: pack }), 'ko')
    const previous = {
      'cron.control.stopped': '실행 취소됨',
      'settings.billing.errors.remoteSpendingRevoked.title': '원격 지출가 중지되었습니다',
      'settings.billing.errors.monthlyCapExceeded.messageHeadroom': '🔴 월간 지출 한도 도달 — 남은 한도 ${0}.',
      'keybinds.actions.profile.create': '프로필 만들기',
      'desktop.newChatsProfile': '새 채팅은 {0} 프로필을 사용합니다.'
    }

    await sync(previous)
    expect(resolveTranslations('ko', 'classic').keybinds.actions['profile.create']).toBe('프로필 만들기')
    expect(resolveTranslations('ko', 'redesign').keybinds.actions['profile.create']).toBe('에이전트 만들기')
    for (const shell of ['classic', 'redesign'] as const) {
      const ko = resolveTranslations('ko', shell)
      expect(ko.cron.control.stopped).toBe('실행 중지됨')
      expect(ko.settings.billing.errors.remoteSpendingRevoked.title).toBe('원격 지출이 중지되었습니다')
      expect(ko.settings.billing.errors.monthlyCapExceeded.messageHeadroom('12')).toBe('🔴 이번 요청은 월 지출 한도를 초과합니다. 남은 한도 $12')
    }
    expect(resolveTranslations('ko', 'classic').desktop.newChatsProfile('BMO')).toBe('새 채팅은 BMO 프로필을 사용합니다.')
    expect(resolveTranslations('ko', 'redesign').desktop.newChatsProfile('BMO')).toBe('새 채팅은 BMO 에이전트를 사용합니다.')

    await sync({
      ...previous,
      'cron.control.stopped': '우리 팀 작업 중지',
      'keybinds.actions.profile.create': '우리 팀 공간 만들기',
      'desktop.newChatsProfile': '우리 팀: {0}'
    })
    for (const shell of ['classic', 'redesign'] as const) {
      const ko = resolveTranslations('ko', shell)
      expect(ko.cron.control.stopped).toBe('우리 팀 작업 중지')
      expect(ko.keybinds.actions['profile.create']).toBe('우리 팀 공간 만들기')
      expect(ko.desktop.newChatsProfile('BMO')).toBe('우리 팀: BMO')
    }
  })

  it('preserves custom Korean consent text and the independent diagnostics notice', async () => {
    const consent = '우리 팀 전용: Nous에 전체 로그를 전송할까요?'
    const notice = '진단 창의 별도 동의 안내입니다.'
    await syncBackendLocalePacks(backend([{ id: 'ko' }], { ko: {
      'commandCenter.maintenance.debugShareConfirmDesc': consent,
      'sendDiagnostics.privacyNotice': notice
    } }), 'ko')

    const ko = resolveTranslations('ko')
    expect(ko.commandCenter.maintenance.debugShareConfirmDesc).toBe(consent)
    expect(ko.sendDiagnostics.privacyNotice).toBe(notice)
  })

  it('registers the backend language list and the desktop pack for the requested language', async () => {
    const calls: Call[] = []

    const request = backend(
      {
        languages: [
          { id: 'en', endonym: 'English', rtl: false, source: 'bundled' },
          { id: 'pl', endonym: 'Polski', rtl: false, source: 'plugin:hermes-lang-pl' }
        ]
      },
      { pl: { 'common.save': 'Zapisz', 'connectorsPage.searchPlaceholder': '{0} wyników' } },
      calls
    )

    await syncBackendLocalePacks(request, 'pl')

    expect(calls).toContainEqual(['i18n.catalog', { lang: 'pl', surface: 'desktop' }])
    expect(isRegisteredLocale('pl')).toBe(true)
    expect(languageOptions().find(option => option.id === 'pl')).toMatchObject({ endonym: 'Polski', source: 'backend' })
    expect(resolveTranslations('pl').common.save).toBe('Zapisz')
    expect(resolveTranslations('pl').connectorsPage.searchPlaceholder(5)).toBe('5 wyników')
    expect(resolveTranslations('pl').common.cancel).toBe(TRANSLATIONS.en.common.cancel)
  })

  it('accepts a bare array from i18n.languages and skips the catalog call without a requested language', async () => {
    const calls: Call[] = []

    await syncBackendLocalePacks(backend([{ id: 'uk', endonym: 'Українська' }], {}, calls), null)

    expect(calls).toEqual([['i18n.languages', {}]])
    expect(isRegisteredLocale('uk')).toBe(true)
  })

  it('leaves out a language the backend has no Desktop strings for, and keeps rows from older backends', async () => {
    const request = backend(
      {
        languages: [
          { id: 'ko', endonym: '한국어', rtl: false, source: 'bundled', surfaces: ['core', 'tui'] },
          { id: 'it', endonym: 'Italiano', rtl: false, source: 'plugin:hermes-lang-it', surfaces: ['core', 'desktop'] },
          { id: 'ja', endonym: '日本語', rtl: false, source: 'bundled', surfaces: ['core', 'tui'] },
          { id: 'uk', endonym: 'Українська' }
        ]
      },
      {}
    )

    await syncBackendLocalePacks(request, 'ko')

    // Picking ko here would only paint English: it is not offered and not renderable.
    expect(isRegisteredLocale('ko')).toBe(false)
    expect(isSupportedLocaleValue('ko')).toBe(false)
    expect(languageOptions().map(option => option.id)).not.toContain('ko')
    // A pack with Desktop strings, a Desktop-bundled language, and a row without `surfaces` stay.
    expect(isRegisteredLocale('it')).toBe(true)
    expect(isRegisteredLocale('ja')).toBe(true)
    expect(isRegisteredLocale('uk')).toBe(true)
  })

  it('offers a language once its Desktop pack arrives', async () => {
    const request = backend(
      {
        languages: [
          {
            id: 'ko',
            endonym: '한국어',
            rtl: false,
            source: 'plugin:hermes-lang-ko',
            surfaces: ['core', 'tui', 'desktop']
          }
        ]
      },
      { ko: { 'settings.appearance.modelPricingTitle': '모델 가격' } }
    )

    await syncBackendLocalePacks(request, 'ko')

    expect(languageOptions().find(option => option.id === 'ko')).toMatchObject({ endonym: '한국어', source: 'backend' })
    expect(resolveTranslations('ko').settings.appearance.modelPricingTitle).toBe('모델 가격')
  })

  it('is silent on a backend that predates the i18n methods and leaves the registry alone', async () => {
    const debug = vi.spyOn(console, 'debug').mockImplementation(() => {})
    registerAppLocale('pl', { endonym: 'Polski' }, 'backend')

    const request: BackendLocaleRequest = async () => {
      throw new JsonRpcGatewayError('unknown method: i18n.languages', { code: -32601 })
    }

    await expect(syncBackendLocalePacks(request, 'pl')).resolves.toBe(false)

    expect(debug).not.toHaveBeenCalled()
    expect(isRegisteredLocale('pl')).toBe(true)
  })

  it('replaces the previous backend layer and never applies a stale reply', async () => {
    await syncBackendLocalePacks(backend([{ id: 'pl', endonym: 'Polski' }], {}), null)
    expect(isRegisteredLocale('pl')).toBe(true)

    await syncBackendLocalePacks(backend([{ id: 'uk', endonym: 'Українська' }], {}), null)
    expect(isRegisteredLocale('pl')).toBe(false)
    expect(isRegisteredLocale('uk')).toBe(true)

    await syncBackendLocalePacks(backend([{ id: 'pt-br', endonym: 'Português' }], {}), null, () => false)
    expect(isRegisteredLocale('uk')).toBe(true)
    expect(isRegisteredLocale('pt-br')).toBe(false)
  })
})
