import { createMemo, Show } from 'solid-js';
import { t } from '../i18n';
import { forgetAll, hasRemembered, rememberedVersion } from '../session/remembered';

/**
 * "Forget my declines" in the app header on Home: after a confirm, movies this device
 * remembered as Declined or Matched can show up again in new Sessions.
 * Shown only while something is remembered.
 */
export function ForgetDeclines() {
  const shown = createMemo(() => {
    rememberedVersion();
    return hasRemembered();
  });
  let dialog: HTMLDialogElement | undefined;

  return (
    <Show when={shown()}>
      <button class="header-action" type="button" aria-haspopup="dialog" onClick={() => dialog?.showModal()}>
        {t('remembered.forget')}
      </button>

      <dialog ref={dialog} aria-labelledby="forget-title">
        <h2 id="forget-title">{t('remembered.title')}</h2>
        <p>{t('remembered.intro')}</p>
        <div class="dialog-buttons">
          <button type="button" autofocus onClick={() => dialog?.close()}>
            {t('remembered.keep')}
          </button>
          <button type="button" class="primary" onClick={() => {
            dialog?.close();
            forgetAll();
          }}>
            {t('remembered.confirm')}
          </button>
        </div>
      </dialog>
    </Show>
  );
}
