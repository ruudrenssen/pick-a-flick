import { A } from '@solidjs/router';
import { Show } from 'solid-js';
import { TITLES } from '../assets/titles';
import { t } from '../i18n';
import { useTheme } from '../theme';
import { Title } from './Title';

/** A screen for when things went wrong, with its own theme and lettering, and the way back home. */
export function ErrorScreen(props: { kind: 'e401' | 'e404'; title: string; intro?: string }) {
  useTheme(() => props.kind);
  return (
    <main>
      <Title text={props.title} art={TITLES[props.kind]} />
      <Show when={props.intro}>{(intro) => <p>{intro()}</p>}</Show>
      <A href="/" class="primary">{t('common.backHome')}</A>
    </main>
  );
}
