import type { ModelOptionProvider } from '@hermes/shared'
import type { QueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { AuxiliaryModelsResponse, MoaConfigResponse } from '@/hermes'
import { useI18n } from '@/i18n'
import { ChevronDown, Loader2 } from '@/lib/icons'
import { isSubmitEnter } from '@/lib/ime'
import { asText } from '@/lib/text'
import { cn } from '@/lib/utils'
import { normalizeProfileKey } from '@/store/profile'
import type { HermesConfigRecord } from '@/types/hermes'

import { hermesConfigKey } from '../hooks/use-config-record'
import { PageSectionHeader } from '../redesign/page-section'
import { SETTINGS_ROUTE } from '../routes'

import { CONTROL_TEXT } from './constants'
import { FallbackModelsField } from './fallback-models-field'
import { getNested } from './helpers'
import { ModelSelect } from './model-select'
import { ListRow } from './primitives'
import { SettingsCard, SettingsGroup, SettingsLinkRow } from './settings-card'
export type ModelSettingsSubpage = 'auxiliary' | 'delegation' | 'moa'

/** Count complete `{ provider, model }` fallback pairs in `fallback_providers`. */
export function countConfiguredFallbacks(value: unknown): number {
  if (!Array.isArray(value)) {
    return 0
  }

  let count = 0

  for (const item of value) {
    if (item && typeof item === 'object') {
      const record = item as Record<string, unknown>

      if (String(record.provider ?? '').trim() && String(record.model ?? '').trim()) {
        count += 1
      }
    } else if (typeof item === 'string' && item.includes('/')) {
      count += 1
    }
  }

  return count
}

/** Read a profile's fallback count from the active record or React Query config cache without triggering fetches. */
export function fallbackBadgeForProfile(
  queryClient: QueryClient,
  profileName: string,
  currentScope: string | undefined,
  currentConfig: HermesConfigRecord | undefined
): string | undefined {
  const normalized = normalizeProfileKey(profileName)
  const activeKey = currentScope ? normalizeProfileKey(currentScope) : undefined

  const record =
    activeKey && normalized === activeKey && currentConfig
      ? currentConfig
      : queryClient.getQueryData<HermesConfigRecord>(hermesConfigKey(profileName))

  if (!record) {
    return undefined
  }

  const count = countConfiguredFallbacks(getNested(record, 'fallback_providers'))

  return count > 0 ? `${count} fb` : 'no fb'
}

export function FallbackModelsSection({
  description,
  onChange,
  title,
  value
}: {
  description: string
  onChange: (next: Record<string, unknown>[]) => void
  title: string
  value: unknown
}) {
  const { locale } = useI18n()
  const ko = locale === 'ko'
  const configured = countConfiguredFallbacks(value)

  return (
    <SettingsGroup
      description={description}
      id="setting-field-fallback_providers"
      meta={configured > 0 ? (ko ? `${configured}개 설정됨` : `${configured} configured`) : (ko ? '없음' : 'None')}
      title={title}
    >
      <FallbackModelsField onChange={onChange} value={value} variant="card" />
    </SettingsGroup>
  )
}

function auxiliarySummary(auxiliary: AuxiliaryModelsResponse | null, ko: boolean): string {
  const automatic = ko ? '자동' : 'Auto'

  if (!auxiliary) {
    return automatic
  }

  const custom = auxiliary.tasks.filter(task => {
    const provider = (task.provider ?? '').trim().toLowerCase()

    return Boolean(provider && provider !== 'auto' && provider !== 'main')
  }).length

  return custom > 0 ? (ko ? `${custom}개 직접 설정` : `${custom} custom`) : automatic
}

function delegationSummary(config: HermesConfigRecord | undefined, ko: boolean): string {
  const inherit = ko ? '기본 모델 따름' : 'Inherits main'

  if (!config) {
    return inherit
  }

  const backend = asText(getNested(config, 'delegation.backend'))

  if (backend && backend !== 'default') {
    return ko && backend === 'model_map' ? '모델 매핑' : backend
  }

  const model = asText(getNested(config, 'delegation.model'))

  return model || inherit
}

function moaSummary(moa: MoaConfigResponse | null, ko: boolean): string {
  const off = ko ? '꺼짐' : 'Off'

  if (!moa) {
    return off
  }

  const activeName = moa.active_preset || moa.default_preset
  const preset = activeName ? moa.presets[activeName] : undefined

  if (!preset || preset.enabled === false) {
    return off
  }

  return ko && activeName === 'default' ? '기본' : activeName
}

export function MoreModelSettingsSection({
  auxiliary,
  config,
  moa,
  onOpenSubpage
}: {
  auxiliary: AuxiliaryModelsResponse | null
  config: HermesConfigRecord | undefined
  moa: MoaConfigResponse | null
  onOpenSubpage: (page: ModelSettingsSubpage) => void
}) {
  const { locale, t } = useI18n()
  const ko = locale === 'ko'

  return (
    <SettingsGroup
      description={
        ko ? '백그라운드 작업, 위임, 응답 종합에 사용할 모델을 설정합니다.' : 'Specialized models for background tasks, delegation, and synthesis.'
      }
      title={ko ? '추가 모델 설정' : 'More model settings'}
    >
      <SettingsCard data-slot="more-model-settings-card">
        <SettingsLinkRow
          description={ko ? '이미지 이해, 컨텍스트 압축, 웹 콘텐츠 추출 및 백그라운드 작업' : 'Vision, compression, web extraction, and background tasks'}
          meta={auxiliarySummary(auxiliary, ko)}
          onClick={() => onOpenSubpage('auxiliary')}
          title={t.settings.subpages.modelAuxiliary}
        />
        <SettingsLinkRow
          description={ko ? '위임을 받는 하위 에이전트의 모델, 제공업체 및 라우팅 규칙' : 'Model, provider, and routing rules for delegated subagents'}
          meta={delegationSummary(config, ko)}
          onClick={() => onOpenSubpage('delegation')}
          title={t.settings.subpages.advancedDelegation}
        />
        <SettingsLinkRow
          description={ko ? '여러 모델의 응답을 종합 모델이 합치도록 프리셋을 설정합니다.' : 'Combine multiple reference models and an aggregator preset'}
          meta={moaSummary(moa, ko)}
          onClick={() => onOpenSubpage('moa')}
          title={t.settings.subpages.modelMoa}
        />
      </SettingsCard>
    </SettingsGroup>
  )
}

/** Surface global settings that have no top-level Settings Home row from Advanced › Desktop & startup. */
export function AdvancedGlobalLinks() {
  const { locale, t } = useI18n()
  const ko = locale === 'ko'
  const navigate = useNavigate()

  return (
    <SettingsGroup
      description={ko ? '작업 공간 전체에 적용되는 도구와 플러그인 설정입니다.' : 'Additional workspace-wide tools and plugin configuration.'}
      title={ko ? '추가 설정' : 'More settings'}
    >
      <SettingsCard data-slot="advanced-global-links">
        <SettingsLinkRow
          description={ko ? 'Hermes 설정과 에이전트를 백업하거나 다른 기기로 옮깁니다.' : 'Back up or transfer your Hermes setup and agents'}
          onClick={() => void navigate(`${SETTINGS_ROUTE}?tab=backup`)}
          title={t.settings.nav.backup}
        />
        <SettingsLinkRow
          description={ko ? '도구 인증 정보, 제공업체 키, 사용자 지정 환경 변수를 관리합니다.' : 'Tool credentials, provider keys, and custom environment variables'}
          onClick={() => void navigate(`${SETTINGS_ROUTE}?tab=keys`)}
          title={t.settings.nav.apiKeys}
        />
        <SettingsLinkRow
          description={ko ? '설치된 데스크톱 및 에이전트 플러그인을 설정합니다.' : 'Configure installed desktop and agent plugins'}
          onClick={() => void navigate(`${SETTINGS_ROUTE}?tab=plugins`)}
          title={t.settings.nav.plugins}
        />
      </SettingsCard>
    </SettingsGroup>
  )
}

function MainModelControls({
  children,
  enabled,
  label,
  title,
  description
}: {
  children: ReactNode
  enabled?: boolean
  label: string
  title: string
  description: string
}) {
  if (!enabled) {
    return <>{children}</>
  }

  return (
    <SettingsCard>
      <ListRow
        action={
          <Popover>
            <PopoverTrigger asChild>
              <Button aria-label={title} className="max-w-full" size="lg" variant="outline">
                <span className="truncate">{label}</span>
                <ChevronDown />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-[min(28rem,calc(100vw-2rem))] max-h-[80vh] overflow-y-auto">
              {children}
            </PopoverContent>
          </Popover>
        }
        description={description}
        title={title}
      />
    </SettingsCard>
  )
}

function MainModelActionControl({
  activating,
  apiKeyDraft,
  needsSetup,
  onActivateApiKey,
  onApiKeyDraftChange,
  onSelectModel,
  onStartProviderSetup,
  selectedModel,
  selectedProvider,
  selectedProviderModels,
  selectedProviderRow,
  setupIsApiKey
}: {
  activating: boolean
  apiKeyDraft: string
  needsSetup: boolean
  onActivateApiKey: () => void
  onApiKeyDraftChange: (value: string) => void
  onSelectModel: (model: string) => void
  onStartProviderSetup: () => void
  selectedModel: string
  selectedProvider: string
  selectedProviderModels: readonly string[]
  selectedProviderRow?: ModelOptionProvider
  setupIsApiKey: boolean
}) {
  const { t } = useI18n()
  const m = t.settings.model

  if (!needsSetup) {
    return (
      <ModelSelect
        aria-label={m.model}
        className="w-full min-w-0 max-w-full @2xl:w-72 [&_[data-slot=select-value]]:truncate"
        models={selectedProviderModels}
        onValueChange={onSelectModel}
        provider={selectedProviderRow}
        providerSlug={selectedProvider}
        value={selectedModel}
      />
    )
  }

  if (!setupIsApiKey) {
    return (
      <Button onClick={onStartProviderSetup} size="sm" variant="textStrong">
        {m.setUpProvider(selectedProviderRow?.name ?? m.setupProviderFallback)}
      </Button>
    )
  }

  return (
    <div className="grid w-full min-w-0 max-w-full @2xl:w-72 justify-items-end gap-2">
      <Input
        autoComplete="off"
        className={cn('min-w-0', CONTROL_TEXT)}
        onChange={event => onApiKeyDraftChange(event.target.value)}
        onKeyDown={event => {
          if (isSubmitEnter(event)) {
            onActivateApiKey()
          }
        }}
        placeholder={`Paste ${selectedProviderRow?.key_env ?? 'API key'}`}
        type="password"
        value={apiKeyDraft}
      />
      <Button disabled={!apiKeyDraft.trim() || activating} onClick={onActivateApiKey} size="sm">
        {activating && <Loader2 className="size-3.5 animate-spin" />}
        {activating ? 'Activating...' : 'Activate'}
      </Button>
    </div>
  )
}

function MainModelSetupNote({
  needsSetup,
  selectedProviderRow,
  setupIsApiKey
}: {
  needsSetup: boolean
  selectedProviderRow?: ModelOptionProvider
  setupIsApiKey: boolean
}) {
  if (!needsSetup || setupIsApiKey || !selectedProviderRow) {
    return null
  }

  return (
    <p className="mt-2 text-xs text-muted-foreground">
      {selectedProviderRow.auth_type === 'api_key'
        ? `${selectedProviderRow.name} needs an API key — set it up to choose a model.`
        : `${selectedProviderRow.name} signs in through your browser — Hermes runs the flow for you.`}
    </p>
  )
}

export interface MainModelSectionProps {
  activating: boolean
  agentLayout?: boolean
  apiKeyDraft: string
  applying: boolean
  mainDefaults: ReactNode
  mainModel: { model: string; provider: string } | null
  mainNotices: ReactNode
  mainProviderOptions: readonly ModelOptionProvider[]
  needsSetup: boolean
  onActivateApiKey: () => void
  onApiKeyDraftChange: (value: string) => void
  onApply: () => void
  onSelectModel: (model: string) => void
  onStartProviderSetup: () => void
  onSwitchProvider: (slug: string) => void
  selectedModel: string
  selectedProvider: string
  selectedProviderModels: readonly string[]
  selectedProviderRow?: ModelOptionProvider
  setupIsApiKey: boolean
  unifiedLayout?: boolean
}

export function MainModelSection(props: MainModelSectionProps) {
  const { t } = useI18n()
  const m = t.settings.model
  const {
    agentLayout,
    applying,
    mainDefaults,
    mainModel,
    mainNotices,
    mainProviderOptions,
    needsSetup,
    onApply,
    onSwitchProvider,
    selectedModel,
    selectedProvider,
    selectedProviderRow,
    setupIsApiKey,
    unifiedLayout
  } = props

  const rows = (
    <>
      <ListRow
        action={
          <Select onValueChange={onSwitchProvider} value={selectedProviderRow?.slug ?? selectedProvider}>
            <SelectTrigger
              aria-label={m.provider}
              className={cn(
                'w-full min-w-0 max-w-full @2xl:w-72 [&_[data-slot=select-value]]:truncate',
                CONTROL_TEXT
              )}
            >
              <SelectValue placeholder={m.provider} />
            </SelectTrigger>
            <SelectContent>
              {mainProviderOptions.map(provider => (
                <SelectItem key={provider.slug || 'none'} value={provider.slug || 'none'}>
                  {provider.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        }
        title={m.provider}
      />
      <ListRow action={<MainModelActionControl {...props} />} title={m.model} />
    </>
  )

  const fields = (
    <>
      {!unifiedLayout && <p className="mb-3 text-xs text-muted-foreground">{m.appliesDesc}</p>}
      {unifiedLayout ? rows : <div className="grid gap-1">{rows}</div>}
      {!needsSetup && (
        <div className={unifiedLayout ? 'unified-model-apply-row' : 'flex justify-end pt-1'}>
          <Button disabled={!selectedProvider || !selectedModel || applying} onClick={onApply} size="sm">
            {applying && <Loader2 className="size-3.5 animate-spin" />}
            {applying ? m.applying : t.common.apply}
          </Button>
        </div>
      )}
      <MainModelSetupNote
        needsSetup={needsSetup}
        selectedProviderRow={selectedProviderRow}
        setupIsApiKey={setupIsApiKey}
      />
    </>
  )

  if (unifiedLayout) {
    return (
      <SettingsGroup description={m.appliesDesc} title={t.settings.subpages.modelMain}>
        <SettingsCard data-slot="unified-main-model-card">{fields}</SettingsCard>
        {mainNotices}
      </SettingsGroup>
    )
  }

  return (
    <section className={agentLayout ? 'agent-settings-main-model' : undefined}>
      {agentLayout && <PageSectionHeader heading="h3" title={t.settings.subpages.modelMain} />}
      <MainModelControls
        description={m.appliesDesc}
        enabled={agentLayout}
        label={mainModel?.model || m.model}
        title={m.model}
      >
        {fields}
        {!agentLayout && mainDefaults}
        {!agentLayout && mainNotices}
      </MainModelControls>
      {/* A closed picker popover must not hide a load or apply failure. */}
      {agentLayout && mainNotices}
    </section>
  )
}
