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
        <p>{t('app.tagline')}</p>
        <Title text={APP_NAME} art={TITLES.home} />
      </header>

      <div class={styles['join-with-code']}>
        <JoinForm onJoin={(code) => navigate(`/${code}`)} />
      </div>

      <p>
        <A href="/create" tabIndex={0}>{t('home.create')}</A>
      </p>
    </main>
  );
}
