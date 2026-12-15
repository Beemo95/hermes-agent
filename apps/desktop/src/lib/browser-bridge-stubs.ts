import type { DesktopBootProgress, DesktopBootstrapState } from '@/global'
import { bootReadyCopy } from '@/lib/boot-copy'
import { koreanCopy, shellCopy } from '@/lib/shell-copy'
function noopUnsubscribe(): () => void {
  return () => undefined
}

function readyBootProgress(): DesktopBootProgress {
  return {
    error: null,
    fakeMode: false,
    message: bootReadyCopy(),
    phase: 'runtime.ready',
    progress: 100,
    running: false,
    timestamp: Date.now()
  }
}

function readyBootstrapState(): DesktopBootstrapState {
  return {
    active: false,
    // A browser host never runs an in-app bundled payload.
    bundled: false,
    completedAt: Date.now(),
    error: null,
    log: [],
    manifest: null,
    setupChoice: null,
    stages: {},
    startedAt: null,
    unsupportedPlatform: null
  }
}

const reconfiguration = () => shellCopy(
  { classic: 'Gateway reconfiguration', redesign: 'Machine reconfiguration' },
  { classic: '게이트웨이 재설정', redesign: '기기 재설정' }
)

function browserUnsupported(feature: string): Error {
  return new Error(koreanCopy(`${feature} is not available in the browser-hosted Desktop`, `Webapp에서는 ${feature} 기능을 사용할 수 없습니다.`))
}

// Bridge members that need no per-install state: native-only capabilities
// answered with a fixed browser result, a refusal, or a no-op.
export const BROWSER_BRIDGE_STUBS = {
  applyConnectionConfig: async () => {
    throw browserUnsupported(reconfiguration())
  },
  cancelBootstrap: async () => ({ cancelled: false, ok: true }),
  // Rendering an untrusted link must not contact its destination. PrettyLink
  // uses the URL slug when no title is available; Electron keeps its resolver.
  fetchLinkTitle: async () => '',
  cloud: {
    agentSignIn: async (dashboardUrl: string) => ({ baseUrl: dashboardUrl, connected: false }),
    cancelLogin: async () => ({ cancelled: false }),
    discover: async () => ({ agents: [] }),
    login: async () => ({ ok: false, portalBaseUrl: '', signedIn: false }),
    loginUrl: async () => ({ url: null }),
    logout: async () => ({ ok: true, portalBaseUrl: '', signedIn: false }),
    status: async () => ({ portalBaseUrl: '', signedIn: false })
  },
  continueBootstrapLocal: async () => ({ ok: true }),
  getBootProgress: async () => readyBootProgress(),
  getBootstrapState: async () => readyBootstrapState(),
  // Venv/plugin receipts live on the server host; a browser tab has none of its own.
  getSyncStatus: async () => null,
  getRemoteDisplayReason: async () => koreanCopy('Browser-hosted Desktop uses this server as its backend', 'Webapp은 이 서버를 백엔드로 사용합니다.'),
  windowControls: {
    custom: false,
    minimize: () => {
      throw browserUnsupported(koreanCopy('Native window controls', '앱 창 제어'))
    },
    toggleMaximize: () => {
      throw browserUnsupported(koreanCopy('Native window controls', '앱 창 제어'))
    },
    close: () => {
      throw browserUnsupported(koreanCopy('Native window controls', '앱 창 제어'))
    }
  },
  getPathForFile: () => '',
  normalizePreviewTarget: async () => null,
  onBackendExit: noopUnsubscribe,
  onBootProgress: noopUnsubscribe,
  onBootstrapEvent: noopUnsubscribe,
  onFoundInPage: noopUnsubscribe,
  probeConnectionConfig: async (remoteUrl: string) => ({
    authMode: 'unknown' as const,
    baseUrl: remoteUrl,
    error: koreanCopy(`${reconfiguration()} is unavailable in browser-hosted Desktop`, `Webapp에서는 ${reconfiguration()} 기능을 사용할 수 없습니다.`),
    providers: [],
    reachable: false,
    version: null
  }),
  revealLogs: async () => ({
    error: koreanCopy('Native log reveal is unavailable in browser-hosted Desktop', 'Webapp에서는 서버의 로그 폴더를 열 수 없습니다.'),
    ok: false,
    path: ''
  }),
  repairBootstrap: async () => ({ ok: true }),
  resetBootstrap: async () => ({ ok: true }),
  saveConnectionConfig: async () => {
    throw browserUnsupported(reconfiguration())
  },
  sanitizeWorkspaceCwd: async (cwd?: null | string) => ({ cwd: cwd || '', sanitized: false }),
  sshConfigHosts: async () => ({ hosts: [] }),
  sshResolveHost: async () => ({ hostname: null, identityFile: null, port: null, user: null }),
  stopFindInPage: async () => undefined,
  themes: {
    fetchMarketplace: async (id: string) => ({ displayName: id, extensionId: id, themes: [] }),
    searchMarketplace: async () => []
  },
  uninstall: {
    openAppsSettings: async () => undefined,
    run: async () => ({ error: koreanCopy('Run `hermes uninstall` on the server host', '서버 호스트에서 `hermes uninstall` 명령어를 실행하세요.'), ok: false }),
    summary: async () => ({
      agent_installed: true,
      // Package removal belongs to the server host, never this browser tab.
      code_removal_allowed: false,
      gui_installed: true,
      hermes_home: '',
      // No OS package owns a browser tab either: About shows no uninstall section.
      native_removal_instructions: null,
      packaged_app_paths: [],
      platform: 'browser',
      source_built_artifacts: [],
      userdata_dir: '',
      userdata_exists: true
    })
  },
  // Update holds are an Electron boot state; a browser boot never reports one.
  updateHold: {
    quit: async () => ({ ok: false }),
    recheck: async () => ({ ok: false }),
    startAnyway: async () => ({ ok: false })
  },
  updates: {
    apply: async () => ({
      command: 'hermes update',
      manual: true,
      message: koreanCopy('Run `hermes update` on the server host', '서버 호스트에서 `hermes update` 명령어를 실행하세요.'),
      ok: false
    }),
    check: async () => ({
      message: koreanCopy('Use `hermes update` on the server host', '서버 호스트에서 `hermes update` 명령어를 사용하세요.'),
      reason: 'browser-hosted',
      supported: false
    }),
    onProgress: noopUnsubscribe
  }
} satisfies Partial<Window['hermesDesktop']>
