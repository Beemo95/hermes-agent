import { load } from 'js-yaml'

import koreanYaml from '../../../../locales/ko.desktop.yaml?raw'

let bundled: Record<string, string> | undefined

export function bundledKoreanMessages(): Readonly<Record<string, string>> {
  if (!bundled) {
    const translations = load(koreanYaml)
    if (!translations || typeof translations !== 'object' || Array.isArray(translations)) {
      throw new Error('The bundled Korean Desktop catalog is not a mapping')
    }

    bundled = Object.fromEntries(Object.entries(translations).filter(([, value]) => typeof value === 'string'))
  }

  return bundled
}

// The gateway can still serve a copy of BMO 1.0.2 from a profile overlay. Its public-paste
// notice is not consent for 1.0.3's private full-log upload. Match both key AND exact old
// wording: keep all other custom translations, including custom wording on these same keys.
const previousBmoCopy: Record<string, string | string[]> = {
  // Refresh only exact old BMO entries. The optional reset time now uses a formatter
  // instead of a flat template; remove that template to expose the formatter.
  'onboarding.cliSignIn.stateRateLimited': '요금제 한도 도달 · {0}부터 다시 사용 가능',
  'onboarding.cliSignIn.remove': '{0} 삭제',
  'onboarding.cliSignIn.removeDetail': 'Hermes가 이 계정의 사용을 중단하고 이 컴퓨터에 저장된 로그인 정보를 삭제합니다. 계정 자체는 변경되지 않습니다.',
  'statusStack.control.dismissGoal': '목표 닫기',
  'settings.sessions.defaultDirTitle': '기본 프로젝트 디렉터리',
  'settings.sessions.defaultDirDesc': '다른 폴더를 선택하지 않으면 새 세션은 이 폴더에서 시작됩니다. 설정하지 않으면 홈 디렉터리를 사용합니다.',
  'settings.sessions.updateDirFailed': '기본 디렉터리를 변경하지 못했습니다',
  'settings.sessions.clearDirFailed': '기본 디렉터리 설정을 지우지 못했습니다',
  'composer.voiceAccessAuto': '구독 우선, 소진 시 API 키 사용',
  'commandCenter.maintenance.debugShareConfirm': '디버그 보고서를 공개 텍스트 공유 서비스에 업로드할까요?',
  'commandCenter.maintenance.debugShareConfirmDesc': '공개 텍스트 공유 서비스에 요약 정보를 업로드합니다. Hermes, Python 및 OS 버전, 연결된 플랫폼 및 도구 모음 이름, 설정 키 이름(값 제외), 경고 및 오류 건수가 포함됩니다. 로그 본문이나 메시지 텍스트는 포함되지 않습니다. 게시물은 6시간 후 자동으로 삭제됩니다. paste.rs에 연결할 수 없어 dpaste.com으로 대체하는 경우 하루 동안 공개되며 조기에 삭제할 수 없습니다.',
  'commandCenter.maintenance.debugShareDesc': '요약 정보(버전, 설정 키, 오류 건수, 로그 본문 제외)를 업로드하고 공유 링크 받기(6시간 후 자동 삭제)',
  'commandCenter.maintenance.debugShareLinks': '공유 링크',
  'commandCenter.maintenance.debugShareRunning': '디버그 보고서 업로드 중...',
  'composer.voiceEngineLive': 'GPT-Live (양방향 실시간 통화, Hermes에 작업 위임)',
  // GPT-Live can also use paid Nous credits as of v1.0.4.
  'composer.voiceEngineLiveNeedsKey': ['OpenAI API 키가 필요합니다', 'GPT-Live: 로그인하거나 OpenAI API 키를 추가하세요'],
  'composer.voiceEngineNotInNous': '실시간 음성은 Nous 구독이 아닌 본인의 OpenAI, xAI, Google 또는 ElevenLabs 계정으로 실행됩니다. Nous 구독으로는 음성 인식 + Hermes 음성을 사용할 수 있습니다.',
  'composer.voiceAccessDescription': '실시간 음성은 로그인한 구독 계정이나 본인의 API 키로 이용할 수 있습니다. 둘 다 설정하면 구독 계정을 먼저 사용하고, 요금제의 음성 사용량을 모두 소진하면 API 키로 전환합니다.',
  'notifications.voice.liveUnavailable': 'GPT-Live 음성 채팅을 사용할 수 없습니다: {0}. 대신 음성 인식을 사용합니다.',
  // Old profile overlays still win over the updated Agents destination, even on a new build.
  'keybinds.actions.agents.new': '새 프로필(프로필 페이지)',
  'keybinds.actions.nav.profiles': '프로필 열기',
  'keybinds.categories.profiles': '프로필',
  'profiles.close': '프로필 닫기',
  'profiles.count': '프로필 {0}개',
  'profiles.failedLoad': '프로필을 불러오지 못했습니다',
  'profiles.loading': '프로필을 불러오는 중…',
  'profiles.manageProfiles': '프로필 관리…',
  'profiles.newProfile': '새 프로필',
  'profiles.refresh': '프로필 새로고침',
  'profiles.refreshing': '프로필을 새로고침하는 중',
  'profiles.search': '프로필 검색…',
  'profiles.title': '프로필',
  'sidebar.filter.profile': '프로필',
  'settings.fieldLabels.voice.voiceChatMode': '음성 채팅 모드',
  'settings.fieldDescriptions.voice.voiceChatMode': [
    'chained: 아래 제공업체로 음성 인식 → Hermes → 음성 합성을 거칩니다. gpt-live: 전이중 OpenAI 음성 모델(gpt-live-1) 하나가 듣고 말하며, 실제 요청은 모두 Hermes에 넘깁니다. 선택한 모델이 전체 도구 모음으로 답합니다. OpenAI API 키가 필요하며, 음성 계층은 분당 $0.05가 청구됩니다.',
    '자동 모드에서는 GPT-Live, Grok Voice, Gemini Live 순으로 사용 가능한 첫 번째 서비스를 선택합니다. 모두 사용할 수 없으면 연쇄 방식으로 음성을 텍스트로 바꿔 Hermes에 보내고 응답을 읽어 줍니다. 실시간 음성 모델은 대화를 맡고 실제 작업은 Hermes에 위임합니다. GPT-Live는 ChatGPT 로그인 또는 OpenAI API 키(음성 서비스 분당 $0.05), Grok Voice는 SuperGrok 또는 X Premium+ 로그인이나 xAI API 키, Gemini Live는 Gemini API 키를 사용합니다. 아래에서 서비스별 계정을 선택하세요. ElevenLabs Realtime은 직접 선택해야 하며 ElevenLabs API 키와 요금제 크레딧을 사용합니다(분당 $0.08에 모델 토큰 비용 별도).'
  ]
}

export function refreshLegacyKoreanCopy(messages: Record<string, string>): void {
  for (const [key, previous] of Object.entries(previousBmoCopy)) {
    if (Array.isArray(previous) ? !previous.includes(messages[key]) : messages[key] !== previous) {
      continue
    }

    const current = bundledKoreanMessages()[key]
    if (current === undefined) {
      delete messages[key]
    } else {
      messages[key] = current
    }
  }
}
