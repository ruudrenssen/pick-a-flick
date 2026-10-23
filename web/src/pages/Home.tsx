import { A, useNavigate } from '@solidjs/router';
import { createSignal } from 'solid-js';
import { APP_NAME } from '../config';
import { TITLES } from '../assets/titles';
import { Title } from '../components/Title';
import { t } from '../i18n';
import { useTheme } from '../theme';

export function Home() {
  const navigate = useNavigate();
  const [code, setCode] = createSignal('');
  useTheme(() => 'home');

  return (
    <main>
      <p>{t('app.tagline')}</p>
      <Title text={APP_NAME} art={TITLES.home} />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          navigate(`/${code().toUpperCase()}`);
        }}
      >
        <h2>{t('home.join.title')}</h2>
        <label>
          {t('home.join.code')}{' '}
          <input
            value={code()}
            onInput={(e) => setCode(e.currentTarget.value.trim())}
            required
            pattern="[A-Za-z]{4}"
            maxLength={4}
            autocapitalize="characters"
            autocomplete="off"
            placeholder='____'
          />
        </label>{' '}
        <button type="submit" tabIndex={0}>{t('home.join.submit')}</button>
      </form>

      <p>
        <A href="/create" class="primary" tabIndex={0}>{t('home.create')}</A>
      </p>
    </main>
  );
}
