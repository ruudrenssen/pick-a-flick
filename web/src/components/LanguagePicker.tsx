import { createEffect, createResource, For } from 'solid-js';
import { api, unwrap } from '../api/client';
import { language, languageOptions, setFallbackChains, setLanguage, t } from '../i18n';
import styles from './LanguagePicker.module.css'

export function LanguagePicker() {
  const [languages] = createResource(() => unwrap(api.GET('/catalog/languages')));

  createEffect(() => {
    const list = languages();
    if (list) setFallbackChains(Object.fromEntries(list.map((l) => [l.code, l.fallbacks])));
  });

  return (
    <label class={styles['language-picker']}>
      <span class='sr-only'>{t('language.label')}</span>
      <select value={language()} onChange={(e) => setLanguage(e.currentTarget.value)}>
        <For each={languageOptions(languages() ?? [], language())}>
          {(l) => (
            <option value={l.code} selected={l.code === language()}>
              {l.englishName}
            </option>
          )}
        </For>
      </select>
    </label>
  );
}