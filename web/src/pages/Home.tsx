import { A, useNavigate } from '@solidjs/router';
import { createSignal } from 'solid-js';
import { APP_NAME } from '../config';
import { TITLES } from '../assets/titles';
import { Title } from '../components/Title';
import { t } from '../i18n';
import { useTheme } from '../theme';
import { JoinForm } from '../components/JoinForm';
import styles from './Home.module.css'

export function Home() {
  const navigate = useNavigate();
  const [code, setCode] = createSignal('');
  useTheme(() => 'home');

  return (
    <main class={styles['home']}>
      <header class={styles['home-header']}>
        <p class={styles['home-tagline']}>{t('app.tagline')}</p>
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
