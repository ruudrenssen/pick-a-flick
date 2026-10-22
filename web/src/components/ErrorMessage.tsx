import { Show } from 'solid-js';
import { t } from '../i18n';

export function ErrorMessage(props: { error: unknown; onRetry?: () => void }) {
  const message = () => (props.error instanceof Error ? props.error.message : String(props.error));
  return (
    <div role="alert">
      <p>{t('common.error', { message: message() })}</p>
      <Show when={props.onRetry}>
        {(retry) => (
          <button type="button" onClick={() => retry()()}>
            {t('common.retry')}
          </button>
        )}
      </Show>
    </div>
  );
}
