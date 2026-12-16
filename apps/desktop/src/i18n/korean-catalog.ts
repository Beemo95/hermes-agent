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
