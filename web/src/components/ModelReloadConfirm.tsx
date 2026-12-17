import { useI18n } from "@/i18n";
import { ConfirmDialog } from "@/components/ConfirmDialog";

/**
 * Confirm + full-page reload after a model change.
 *
 * Changing the main model persists to config.yaml, but the RUNNING chat keeps
 * its model until its session is rebuilt. A full reload (fresh PTY session that
 * boots its agent from the just-saved config) is the reliable way to apply it —
 * the in-place hot-swap and partial remount both proved unreliable. We confirm
 * first because the reload starts a fresh chat (the current one stays resumable
 * in Sessions and the agent's memory is kept).
 *
 * Shared by the chat sidebar picker and the Models page so both behave
 * identically. `model` is the short model name awaiting confirmation, or null
 * when the dialog is closed.
 */
export function ModelReloadConfirm({
  model,
  description,
  onCancel,
}: {
  model: string | null;
  /** Override the default body copy (e.g. the Models-page phrasing). */
  description?: string;
  onCancel: () => void;
}) {
  const ko = useI18n().locale === "ko";
  const body =
    description ??
    (ko
      ? `${model ?? ""} 모델로 전환하면 새 채팅이 시작됩니다. 현재 채팅은 세션 목록에 남으며 에이전트의 메모리도 유지됩니다. 지금 새로고침할까요?`
      : `Switching to ${model ?? ""} starts a fresh chat. Your current chat stays in your Sessions list and the agent's memory is kept. Reload now to apply it?`);
  return (
    <ConfirmDialog
      open={model !== null}
      title={ko ? "모델을 전환할까요?" : "Switch model?"}
      description={body}
      confirmLabel={ko ? "새로고침" : "Reload"}
      onConfirm={() => window.location.reload()}
      onCancel={onCancel}
    />
  );
}
