import { A, useNavigate } from '@solidjs/router';
import { Show } from 'solid-js';
import { Portal } from 'solid-js/web';
import { APP_NAME } from '../config';
import { TITLES } from '../assets/titles';
import { ForgetDeclines } from '../components/ForgetDeclines';
import { Title } from '../components/Title';
import { headerSlot } from '../headerSlot';
import { t } from '../i18n';
import { useTheme } from '../theme';
import { JoinForm } from '../components/JoinForm';
import styles from './Home.module.css'

export function Home() {
  const navigate = useNavigate();
  useTheme(() => 'home');

  return (
    <main class={styles['home']}>
      {/* Only here, where new Sessions start, so it never crowds a Session's own header actions. */}
      <Show when={headerSlot()}>
        {(slot) => (
          <Portal mount={slot()}>
            <ForgetDeclines />
          </Portal>
        )}
      </Show>

      <header class={styles['home-header']}>
        <Title text={APP_NAME} art={TITLES.home} />
      </header>

      <div class={styles['join-with-code']}>
        <JoinForm onJoin={(code) => navigate(`/${code}`)} />
      </div>

      <div class={styles['create']}>
        <div class={styles['create-description']}>
          {t('home.create.description')}
        </div>
        <A href="/create" tabIndex={0}>{t('home.create.cta')}</A>
      </div>
    </main>
  );
}
