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
