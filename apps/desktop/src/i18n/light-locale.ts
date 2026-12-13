import type { I18nConfigClient } from './context'

export const LIGHT_LOCALE_KEY = 'hermes.desktop.light.locale.v1'

export function isLightDesktop(): boolean {
  return typeof window !== 'undefined' && window.hermesDesktop?.light === true
}

/** App chrome is a local setting in Light. The Webapp and bundled Desktop
 *  keep their existing profile-owned display.language behavior. */
export const lightLocaleConfigClient: I18nConfigClient = {
  getConfig: async () => ({ display: { language: window.localStorage.getItem(LIGHT_LOCALE_KEY) } }),
  saveConfig: async config => {
    const display = config.display
    const locale = display && typeof display === 'object' && 'language' in display ? display.language : undefined

    if (typeof locale !== 'string') {
      return { ok: false }
    }

    window.localStorage.setItem(LIGHT_LOCALE_KEY, locale)

    return { ok: true }
  }
}
