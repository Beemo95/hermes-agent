import { useStore } from '@nanostores/react'

import { $runtimeLocale } from './runtime-locale'

/** Subscribe to the renderer locale for inline, non-catalog UI copy. */
export function useKoreanUi(): boolean {
  return useStore($runtimeLocale) === 'ko'
}
