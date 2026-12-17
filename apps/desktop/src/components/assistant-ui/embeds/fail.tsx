import { useI18n } from '@/i18n'

export function EmbedFail({ label }: { label: string }) {
  const { locale } = useI18n()
  return (
    <span className="grid min-h-32 w-full place-items-center p-4">
      <span className="text-xs font-medium text-(--ui-red)">{locale === 'ko' ? `${label} 임베드를 불러오지 못했습니다` : `Failed to load ${label} embed`}</span>
    </span>
  )
}
