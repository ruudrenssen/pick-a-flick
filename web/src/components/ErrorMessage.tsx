import { Show } from 'solid-js';
import { t } from '../i18n';
import { Notice } from './Notice';

export function ErrorMessage(props: { error: unknown; onRetry?: () => void }) {
  const message = () => (props.error instanceof Error ? props.error.message : String(props.error));
  return (
    <div role="alert">
      <Notice kind="error">{t('common.error', { message: message() })}</Notice>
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
