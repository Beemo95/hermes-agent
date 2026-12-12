import { load } from 'js-yaml'

import koreanYaml from '../../../../locales/ko.desktop.yaml?raw'

import type { I18nConfigClient } from './context'
import { registerAppLocale } from './registry'

const STORAGE_KEY = 'hermes.desktop.light.locale.v1'

export function isLightDesktop(): boolean {
  return typeof window !== 'undefined' && window.hermesDesktop?.light === true
}

/** Light can show its connection screen before any Gateway exists. Register
 *  the same catalog used by the server; later backend overrides still layer on it. */
export function installLightLocale() {
  if (!isLightDesktop()) {
    return
  }

  const translations = load(koreanYaml)
  if (!translations || typeof translations !== 'object' || Array.isArray(translations)) {
    throw new Error('The bundled Korean Desktop catalog is not a mapping')
  }

  registerAppLocale('ko', {
    endonym: '한국어',
    englishName: 'Korean',
    translations: Object.fromEntries(Object.entries(translations).filter(([, value]) => typeof value === 'string'))
  })
}

/** App chrome is a local setting in Light. The Webapp and bundled Desktop
 *  keep their existing profile-owned display.language behavior. */
export const lightLocaleConfigClient: I18nConfigClient = {
  getConfig: async () => ({ display: { language: window.localStorage.getItem(STORAGE_KEY) } }),
  saveConfig: async config => {
    const display = config.display
    const locale = display && typeof display === 'object' && 'language' in display ? display.language : undefined

    if (typeof locale !== 'string') {
      return { ok: false }
    }

    window.localStorage.setItem(STORAGE_KEY, locale)

    return { ok: true }
  }
}
