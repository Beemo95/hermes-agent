import { useStore } from '@nanostores/react'

import { $openSheet, toggleShellSheet } from '@/app/shell/shell-sheet'
import { TitlebarIcon } from '@/app/shell/titlebar-icon'
import { Button } from '@/components/ui/button'
import { Tip } from '@/components/ui/tooltip'
import { useI18n } from '@/i18n'

/** Compact page menu used by the workspace (Inbox, Kanban) and full-page overlays. */
export function PortalCompactPageNavToggle({ sheet = 'nav' }: { sheet?: 'nav' | 'page' }) {
  const { t } = useI18n()
  const navOpen = useStore($openSheet) === sheet
  const label = navOpen ? t.titlebar.hideSidebar : t.titlebar.showSidebar

  return (
    <div className="portal-chat-bar-leading" data-slot="portal-chat-bar-leading">
      <Tip label={label} placement="toolbar">
        <Button
          aria-expanded={navOpen}
          aria-label={label}
          className="portal-chrome-button"
          data-slot="portal-workspace-page-nav-toggle"
          onClick={() => toggleShellSheet(sheet)}
          onPointerDown={event => event.stopPropagation()}
          size="icon-titlebar"
          type="button"
          variant="ghost"
        >
          <TitlebarIcon name="menu" />
        </Button>
      </Tip>
    </div>
  )
}
