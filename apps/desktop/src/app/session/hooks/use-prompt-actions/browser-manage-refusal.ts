import { hostHas } from '@/lib/host-capabilities'
import { koreanCopy, shellCopy } from '@/lib/shell-copy'

// A remote connection refuses /browser connect|disconnect: both drive the CDP
// connection inside the gateway process. The Webapp is always remote and has no
// local gateway to switch to, so it names the machine the command acts on instead.
export const remoteBrowserManageRefusal = (action: 'connect' | 'disconnect'): string =>
  hostHas('webappCopy')
    ? koreanCopy(
        `/browser ${action} isn't available in the Webapp — it manages a Chromium-family browser on the machine running Hermes. Run it from Hermes Desktop or the CLI on that machine.`,
        `/browser ${action} 명령어는 Webapp에서 사용할 수 없습니다. Hermes가 실행되는 기기의 Chromium 계열 브라우저를 관리하는 명령어이므로 해당 기기의 Hermes Desktop 또는 CLI에서 실행하세요.`
      )
    : shellCopy({
        classic:
          '/browser connect manages a Chromium-family browser on the gateway host — only available when connected to a local gateway.',
        redesign:
          '/browser connect manages a Chromium-family browser on the machine running Hermes — only available when connected to the local machine.'
      }, {
        classic: `/browser ${action} 명령어는 게이트웨이 호스트의 Chromium 계열 브라우저를 관리합니다. 로컬 게이트웨이에 연결되어 있을 때만 사용할 수 있습니다.`,
        redesign: `/browser ${action} 명령어는 Hermes가 실행되는 기기의 Chromium 계열 브라우저를 관리합니다. 로컬 기기에 연결되어 있을 때만 사용할 수 있습니다.`
      })
