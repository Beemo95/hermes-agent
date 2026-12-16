import { atom } from 'nanostores'

import type { Locale } from './types'

/** Dependency-light active locale for low-level display copy. */
export const $runtimeLocale = atom<Locale>('en')
