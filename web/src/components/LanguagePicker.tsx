import { createEffect, createResource, For } from 'solid-js';
import { api, unwrap } from '../api/client';
import { language, setFallbackChains, setLanguage, t } from '../i18n';
import styles from './LanguagePicker.module.css'

export function LanguagePicker() {
  const [languages] = createResource(() => unwrap(api.GET('/catalog/languages')));

  createEffect(() => {
    const list = languages();
    if (list) setFallbackChains(Object.fromEntries(list.map((l) => [l.code, l.fallbacks])));
  });

  // The browser's language may not be in TMDB's list; offer it anyway so the picker shows it.
  const options = () => {
    const list = languages() ?? [];
    return list.some((l) => l.code === language())
      ? list
      : [{ code: language(), englishName: language(), nativeName: '' }, ...list];
  };

  return (
    <label class={styles['language-picker']}>
      <span class='sr-only'>{t('language.label')}</span>
      <select value={language()} onChange={(e) => setLanguage(e.currentTarget.value)}>
        <For each={options()}>
          {(l) => (
            <option value={l.code} selected={l.code === language()}>
              {l.nativeName && l.nativeName !== l.englishName ? `${l.nativeName} (${l.englishName})` : l.englishName}
              {l.code.includes('-') ? ` ${l.code.split('-')[1]}` : ''}
            </option>
          )}
        </For>
      </select>
    </label>
  );
}
