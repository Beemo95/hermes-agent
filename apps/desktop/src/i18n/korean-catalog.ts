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


/** The Classic labels stay in the flat pack for older clients. Redesign changes only exact
 *  stock values. Profile- and plugin-supplied custom text still wins at its normal precedence. */
const redesignedProfileCopy: Readonly<Record<string, string>> = {
  'assistant.catalogInstall.targetProfile': '{0} 에이전트에 설치',
  'desktop.newChatsProfile': '새 채팅은 {0} 에이전트를 사용합니다.',
  'desktop.noProfileNamed': '“{0}”이라는 에이전트가 없습니다. 사용 가능: {1}',
  'desktop.profileStatus': '에이전트: {0}. 다른 에이전트에서 채팅을 시작하려면 /profile <name> 명령을 사용하거나 ‘새 세션’ 선택 메뉴를 사용하세요.',
  'desktop.setProfileFailed': '에이전트를 설정하지 못했습니다',
  'desktop.unknownProfile': '알 수 없는 에이전트',
  'keybinds.actions.profile.create': '에이전트 만들기',
  'keybinds.actions.profile.default': '기본 에이전트로 전환',
  'keybinds.actions.profile.next': '다음 에이전트',
  'keybinds.actions.profile.prev': '이전 에이전트',
  'keybinds.actions.profile.toggleAll': '모든 에이전트 보기 전환',
  'skills.openAgentSettings': '에이전트 설정',
  ...Object.fromEntries(Array.from({ length: 18 }, (_, index) => [
    'keybinds.actions.profile.switch.' + (index + 1),
    (index + 1) + '번 에이전트로 전환'
  ]))
}

export function redesignKoreanProfileWording(messages: Record<string, unknown>): Record<string, string> | undefined {
  const bundled = bundledKoreanMessages()
  const replacements: Record<string, string> = {}

  for (const [key, text] of Object.entries(redesignedProfileCopy)) {
    if (typeof messages[key] === 'string' && messages[key] === bundled[key]) {
      replacements[key] = text
    }
  }

  return Object.keys(replacements).length ? replacements : undefined
}

// The gateway can still serve a copy of BMO 1.0.2 from a profile overlay. Its public-paste
// notice is not consent for 1.0.3's private full-log upload. Match both key AND exact old
// wording: keep all other custom translations, including custom wording on these same keys.
const previousBmoCopy: Record<string, string | string[]> = {
  // A previous BMO bundle can also arrive from a still-running backend. Refresh only
  // exact defaults, keeping custom wording and its normal overlay precedence.
  // Match exact v1.0.4 defaults. The preview limit and telemetry consent copy changed.
  'preview.largeBody': '{0}의 크기는 {1}입니다. Hermes는 처음 512 KB만 표시합니다.',
  'preview.truncated': '처음 512 KB를 표시합니다.',
  'sharedMetrics.collectedModels': '모델: 사용한 모델, 토큰 합계',
  'agents.title': '생성 트리',
  'cron.control.stopped': '실행 취소됨',
  'onboarding.externalPending': '{0}는 전용 CLI로 로그인합니다. 터미널에서 다음 명령을 실행한 뒤 돌아와 "로그인했습니다"를 선택하세요:',
  'rightSidebar.terminalGatewayTooOldBody': '이 머신의 Hermes 버전은 원격 터미널을 지원하지 않습니다. 해당 머신에서 Hermes를 업데이트한 후 새 터미널을 여세요.',
  'rightSidebar.terminalGatewayUnresolvedBody': '데스크톱 앱에서 저장된 머신 목록을 불러오지 못해 아직 터미널을 열 수 없습니다. 목록을 불러오면 자동으로 열립니다.',
  'sendDiagnostics.uploadIdFallback': '보기 링크가 반환되지 않았습니다. 지원 요청 시 업로드 ID {0}를 알려주세요',
  'settings.billing.errors.cliBillingDisabled.message': '이 계정은 원격 지출가 꺼져 있습니다. 결제 관리자가 포털의 Hermes Agent 페이지에서 켤 수 있습니다.',
  'settings.billing.errors.cliBillingDisabled.title': '원격 지출가 꺼져 있습니다',
  'settings.billing.errors.monthlyCapExceeded.messageHeadroom': '🔴 월간 지출 한도 도달 — 남은 한도 ${0}.',
  'settings.billing.errors.remoteSpendingRevoked.messageByAdmin': '관리자가 이 터미널의 원격 지출를 중지했습니다.',
  'settings.billing.errors.remoteSpendingRevoked.messageBySelf': '이 터미널의 원격 지출를 직접 중지했습니다.',
  'settings.billing.errors.remoteSpendingRevoked.title': '원격 지출가 중지되었습니다',
  'settings.billing.stepUp.deniedBody': '인증은 끝났지만 이 터미널의 원격 지출가 허용되지 않았습니다.',
  'settings.billing.stepUp.successBody': '이 터미널의 원격 지출가 허용되었습니다.',
  'settings.fieldLabels.tts.deepinfra.voice': 'DeepInfra 목소리',
  'settings.fieldLabels.tts.edge.voice': 'Edge 목소리',
  'settings.fieldLabels.tts.elevenlabs.voiceId': 'ElevenLabs 목소리',
  'settings.fieldLabels.tts.gemini.voice': 'Gemini 목소리',
  'settings.fieldLabels.tts.kittentts.voice': 'KittenTTS 목소리',
  'settings.fieldLabels.tts.minimax.voiceId': 'MiniMax 목소리',
  'settings.fieldLabels.tts.mistral.voiceId': 'Mistral 목소리',
  'settings.fieldLabels.tts.openai.voice': 'OpenAI 목소리',
  'settings.fieldLabels.tts.piper.voice': 'Piper 목소리',
  'settings.fieldLabels.tts.xai.voiceId': 'xAI (Grok) 목소리',
  'settings.gateway.signInWith': '{0}로 로그인',
  'settings.gateway.webAccess.modePublicDetail': 'Tailscale Serve 또는 터널처럼 http://127.0.0.1:{0}으로 전달하는 기존 HTTPS 주소입니다.',
  'statusStack.coding.commitPlaceholder': '메시지 ({0}로 커밋)',
  'statusStack.control.clearCriteriaConfirmBody': '이 목표의 모든 기준을 제거하시겠습니까?',
  'statusStack.control.clearGoalConfirmBody': '진행 중인 목표를 지울까요? 이 작업은 되돌릴 수 없습니다.',
  'statusStack.control.clearHeartbeatConfirmBody': '이 하트비트를 지우시겠습니까?',
  'statusStack.control.removeCriterionConfirmBody': '기준 {0}을(를) 제거하시겠습니까?',
  'statusStack.control.stopLoopConfirmBody': '이 반복 실행을 중지하시겠습니까?',
  // Refresh only exact old BMO entries. The optional reset time now uses a formatter
  // instead of a flat template; remove that template to expose the formatter.
  'onboarding.cliSignIn.stateRateLimited': '요금제 한도 도달 · {0}부터 다시 사용 가능',
  'onboarding.cliSignIn.remove': '{0} 삭제',
  'onboarding.cliSignIn.removeDetail': [
    'Hermes가 이 계정의 사용을 중단하고 이 컴퓨터에 저장된 로그인 정보를 삭제합니다. 계정 자체는 변경되지 않습니다.',
    'Hermes가 이 계정 사용을 중단하고 이 컴퓨터에 저장된 로그인 정보를 지웁니다. 계정 자체는 삭제되거나 변경되지 않습니다.'
  ],
  // Keep the updated BMO wording when a profile still sends the previous exact defaults.
  'composer.voiceAccessNextChain': '다음 통화: {0}. 연결할 수 없을 때만 다음 방식으로 전환합니다.',
  'composer.voiceAccessNextNous': '다음 통화: Nous 크레딧 사용(초당 요금 부과)',
  'composer.voiceAccessNousRefresh': 'Nous 크레딧: 통화를 시작할 때 Nous 로그인 상태를 갱신합니다.',
  'notifications.voice.speechUnavailable': '이 에이전트에는 음성이 설정되지 않아 답변을 읽어 줄 수 없습니다. 답변은 채팅에 그대로 남습니다.',
  'onboarding.cliSignIn.codeLabel': '로그인 페이지의 코드',
  'onboarding.cliSignIn.starting': '로그인 페이지 여는 중…',
  'onboarding.cliSignIn.waiting': '브라우저 로그인 대기 중…',
  'redesign.machineVersions.cloudManaged': 'Hermes Cloud에서 업데이트합니다',
  'redesign.machineVersions.updateAllDesc': '최신 버전이 아닌 기기에서 Hermes를 업데이트하고 다시 시작합니다. 그동안 해당 기기에서 진행 중인 채팅이 중단됩니다.',
  'redesign.machineVersions.updateAllUnknown': '버전을 확인할 수 없어 건너뜁니다.',
  'redesign.voiceKinds.autoOption': '자동: 가능하면 실시간 음성 사용',
  'redesign.voiceKinds.howToLive': '실시간 음성이 아직 설정되지 않았습니다. 유료 Nous 계정으로 로그인하면 GPT-Live로 통화할 수 있습니다. 아래에서 다른 엔진을 설정해도 됩니다.',
  'redesign.voiceKinds.menuLiveHint': '실시간으로 통화하려면 유료 Nous 계정이나 ChatGPT로 로그인하거나 OpenAI, xAI, Gemini 중 하나의 API 키를 추가하세요.',
  'redesign.voiceKinds.needsNousOrSignInOrKey': '유료 Nous 계정 로그인, {0} 로그인 또는 {1} API 키 필요',
  'settings.connections.updateAllUnknown': '버전을 확인할 수 없어 건너뜁니다.',
  'settings.gateway.userDevice.overviewDescription': '이 컴퓨터에서 명령어 실행, 파일 편집 및 앱 사용',
  'sidebar.projects.lowDiskBody': '새 워크트리를 만들려면 디스크에 {1} 이상의 여유 공간이 필요합니다. 지금은 {0}만 남았습니다. `hermes worktree prune --emergency` 명령으로 공간을 확보하거나 config.yaml에서 `worktree_min_free_gb: 0`으로 설정해 검사를 끄세요.',
  'sidebar.projects.lowDiskNeeded': '필요 공간',
  'sidebar.resizePinned': '고정 영역 크기 조절(두 번 클릭하면 초기화)',
  'statusStack.control.goalIdleDays': '{0}일간 활동 없음',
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
