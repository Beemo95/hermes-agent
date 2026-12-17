import { applyDocumentLocale } from '@hermes/shared/i18n'

import { readKey, writeKey } from '@/lib/storage'

import { isBundledLocale } from './catalog'
import { bundledKoreanMessages } from './korean-catalog'
import { isRtlLocale, normalizeLocale } from './languages'
import { registerAppLocale } from './registry'
import { setRuntimeI18nLocale } from './runtime'
import type { Locale } from './types'

/** The hint is a locale id only. Never cache remote packs or copy them between profiles. */
export function bootLocale(key: string): Locale {
  const cached = readKey(key)

  return isBundledLocale(cached) ? normalizeLocale(cached) : 'ko'
}

export function rememberBootLocale(key: string, locale: Locale) {
  // Korean is already the default. A pack-only choice waits for the owning backend.
  writeKey(key, isBundledLocale(locale) ? locale : null)
}

/** Register before React, below the backend's live overlay. English remains
 *  the key-level fallback; it is not this edition's startup language. */
export function installKoreanLocale(key: string) {
  registerAppLocale('ko', {
    endonym: '한국어',
    englishName: 'Korean',
    translations: bundledKoreanMessages()
  })

  const locale = bootLocale(key)
  setRuntimeI18nLocale(locale)
  applyDocumentLocale(locale, isRtlLocale(locale))
}
