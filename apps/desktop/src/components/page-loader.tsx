import type { ComponentProps } from 'react'

import { useKoreanUi } from '@/i18n/use-korean-ui'
import { Loader } from '@/components/ui/loader'
import { cn } from '@/lib/utils'

interface PageLoaderProps extends Omit<ComponentProps<'div'>, 'children'> {
  label?: string
}

export function PageLoader({
  'aria-label': ariaLabel,
  className,
  label,
  role = 'status',
  ...props
}: PageLoaderProps) {
  const ko = useKoreanUi()
  return (
    <div
      {...props}
      aria-label={ariaLabel ?? label ?? (ko ? '불러오는 중' : 'Loading')}
      className={cn('grid h-full place-items-center', className)}
      role={role}
    >
      <Loader
        aria-hidden="true"
        className="size-10 text-primary/70"
        pathSteps={220}
        role="presentation"
        strokeScale={0.72}
        type="rose-curve"
      />
    </div>
  )
}
