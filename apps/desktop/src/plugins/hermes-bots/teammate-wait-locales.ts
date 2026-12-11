/**
 * Copy for the "Waiting on teammates" strip above a Bot Chat's composer
 * (`teammate-waits.tsx`). Its own bundle so the strip's keys sit together; wired
 * into `BotsMessages.waiting` for every locale Bot Mode ships.
 */

// A type alias, not an interface: the plugin bundle's index signature must accept it.
export type TeammateWaitMessages = {
  title: string
  queued: string
  claimed: string
  working: string
  waitingClarify: string
  waitingApproval: string
  failed: (reason: string) => string
  /** Plain words for the typed failure reasons (`bots/failure_reasons.py`); `unknown` is the fallback. */
  reasons: Record<string, string> & { unknown: string }
  unknownOutcome: string
  open: string
  dismiss: string
  /** The do-not-resend rule, shown under a row whose outcome is unknown and as the strip's tooltip. */
  neverResent: string
  /** The last poll failed: the rows shown are the last ones the gateway answered. */
  stale: string
}

const en: TeammateWaitMessages = {
  title: 'Waiting on teammates',
  queued: 'Queued',
  claimed: 'Picked up',
  working: 'Working on it',
  waitingClarify: 'Waiting on you — answer its question',
  waitingApproval: 'Waiting on you — approve or deny',
  failed: reason => `Failed: ${reason}`,
  reasons: {
    provider_auth_or_access: 'its model provider rejected the key',
    provider_quota_limit: 'its provider is out of credits',
    provider_rate_limit: 'its provider is rate-limiting',
    provider_server_error: 'its provider is unreachable',
    missing_config: 'it has no model set up',
    model_unavailable: 'its model is unavailable',
    context_overflow: 'its context is full',
    runtime_offline: 'it is offline',
    queued_expired: 'it never picked it up',
    delivery_timeout: 'timed out',
    agent_blocked: 'it is blocked',
    cancelled: 'cancelled',
    unknown: 'unknown error'
  },
  unknownOutcome: 'Outcome unknown',
  open: 'Open',
  dismiss: 'Dismiss',
  neverResent:
    'Nothing here is ever resent. An unknown outcome means the teammate may already have acted — open its chat before asking again.',
  stale: "Couldn't refresh — showing the last known state."
}

const ja: TeammateWaitMessages = {
  title: 'チームメイトの応答待ち',
  queued: '待機中',
  claimed: '受付済み',
  working: '作業中',
  waitingClarify: 'あなたの回答待ち — 質問に答えてください',
  waitingApproval: 'あなたの承認待ち — 承認または拒否',
  failed: reason => `失敗: ${reason}`,
  reasons: {
    provider_auth_or_access: 'モデルプロバイダーがキーを拒否',
    provider_quota_limit: 'プロバイダーのクレジット切れ',
    provider_rate_limit: 'プロバイダーのレート制限',
    provider_server_error: 'プロバイダーに接続できません',
    missing_config: 'モデルが未設定',
    model_unavailable: 'モデルが利用できません',
    context_overflow: 'コンテキストが上限',
    runtime_offline: 'オフライン',
    queued_expired: '受け取られませんでした',
    delivery_timeout: 'タイムアウト',
    agent_blocked: 'ブロック中',
    cancelled: 'キャンセル',
    unknown: '不明なエラー'
  },
  unknownOutcome: '結果不明',
  open: '開く',
  dismiss: '閉じる',
  neverResent:
    'ここにある依頼は自動で再送されません。結果不明の場合、相手がすでに実行した可能性があります。もう一度頼む前にそのチャットを確認してください。',
  stale: '更新できませんでした — 最後に確認した状態を表示しています。'
}

const zh: TeammateWaitMessages = {
  title: '等待队友',
  queued: '排队中',
  claimed: '已接收',
  working: '处理中',
  waitingClarify: '等待你 — 请回答它的问题',
  waitingApproval: '等待你 — 请批准或拒绝',
  failed: reason => `失败：${reason}`,
  reasons: {
    provider_auth_or_access: '模型服务商拒绝了密钥',
    provider_quota_limit: '服务商额度已用完',
    provider_rate_limit: '服务商限流中',
    provider_server_error: '无法连接服务商',
    missing_config: '尚未配置模型',
    model_unavailable: '模型不可用',
    context_overflow: '上下文已满',
    runtime_offline: '已离线',
    queued_expired: '未被接收',
    delivery_timeout: '超时',
    agent_blocked: '已被阻止',
    cancelled: '已取消',
    unknown: '未知错误'
  },
  unknownOutcome: '结果未知',
  open: '打开',
  dismiss: '忽略',
  neverResent: '这里的请求永远不会自动重发。结果未知表示队友可能已经执行——再次请求前请先打开它的聊天查看。',
  stale: '无法刷新——显示的是上次已知的状态。'
}

const zhHant: TeammateWaitMessages = {
  title: '等待隊友',
  queued: '排隊中',
  claimed: '已接收',
  working: '處理中',
  waitingClarify: '等待你 — 請回答它的問題',
  waitingApproval: '等待你 — 請核准或拒絕',
  failed: reason => `失敗：${reason}`,
  reasons: {
    provider_auth_or_access: '模型服務商拒絕了金鑰',
    provider_quota_limit: '服務商額度已用完',
    provider_rate_limit: '服務商限流中',
    provider_server_error: '無法連線服務商',
    missing_config: '尚未設定模型',
    model_unavailable: '模型無法使用',
    context_overflow: '上下文已滿',
    runtime_offline: '已離線',
    queued_expired: '未被接收',
    delivery_timeout: '逾時',
    agent_blocked: '已被封鎖',
    cancelled: '已取消',
    unknown: '未知錯誤'
  },
  unknownOutcome: '結果未知',
  open: '開啟',
  dismiss: '忽略',
  neverResent: '這裡的請求永遠不會自動重送。結果未知表示隊友可能已經執行——再次請求前請先開啟它的聊天查看。',
  stale: '無法重新整理——顯示的是上次已知的狀態。'
}

const ko: TeammateWaitMessages = {
  title: '팀원 작업 대기 중',
  queued: '대기 중',
  claimed: '작업 수락됨',
  working: '작업 중',
  waitingClarify: '사용자 응답 대기 중 — 질문에 답변하세요',
  waitingApproval: '사용자 승인 대기 중 — 허용 또는 거부하세요',
  failed: reason => `실패: ${reason}`,
  reasons: {
    provider_auth_or_access: '모델 제공업체가 키를 거부했습니다',
    provider_quota_limit: '제공업체 크레딧이 소진되었습니다',
    provider_rate_limit: '제공업체가 요청을 제한하고 있습니다',
    provider_server_error: '제공업체에 접근할 수 없습니다',
    missing_config: '모델이 설정되지 않았습니다',
    model_unavailable: '모델을 사용할 수 없습니다',
    context_overflow: '컨텍스트 한도에 도달했습니다',
    runtime_offline: '오프라인 상태입니다',
    queued_expired: '작업을 수락하지 않았습니다',
    delivery_timeout: '시간을 초과했습니다',
    agent_blocked: '차단되었습니다',
    cancelled: '취소되었습니다',
    unknown: '알 수 없는 오류'
  },
  unknownOutcome: '결과 확인 불가',
  open: '열기',
  dismiss: '닫기',
  neverResent: '이곳의 요청은 자동으로 다시 전송되지 않습니다. 결과를 확인할 수 없다면 팀원이 이미 작업했을 수 있으므로 다시 요청하기 전에 해당 채팅을 열어 확인하세요.',
  stale: '새로고침하지 못했습니다 — 마지막으로 확인된 상태를 표시합니다.'
}

export const TEAMMATE_WAIT_LOCALES = { en, ko, ja, zh, 'zh-hant': zhHant }
