import { $runtimeLocale } from '@/i18n/runtime-locale'
import { portalPresentation } from '@/store/shell-presentation'

/**
 * A hardcoded (non-catalog) message in each shell's wording. Classic is `main`'s text verbatim,
 * redesign is the redesign vocabulary (Machines, Agents, ...). Catalog strings get the same split
 * from the redesign overlay (`@/i18n/redesign`); these live beside their call sites.
 * Korean copy may be supplied separately without loading the catalog.
 */
export interface ShellCopy<T = string> {
  classic: T
  redesign: T
}

/** THIS window's wording of `copy`, read per call (the popped-out Browser renders classic).
 *  Depends only on the presentation and locale leaves, so low-level modules can use it. */
export function shellCopy<T>(copy: ShellCopy<T>, ko?: ShellCopy<T>): T {
  const selected = $runtimeLocale.get() === 'ko' && ko ? ko : copy
  return portalPresentation() ? selected.redesign : selected.classic
}

/** A display-only string that does not vary by shell. */
export function koreanCopy<T>(original: T, ko: T): T {
  return $runtimeLocale.get() === 'ko' ? ko : original
}
