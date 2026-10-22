import { A, useNavigate } from '@solidjs/router';
import { createSignal } from 'solid-js';
import { APP_NAME } from '../config';
import { t } from '../i18n';
import { useTheme } from '../theme';

export function Home() {
  const navigate = useNavigate();
  const [code, setCode] = createSignal('');
  useTheme(() => 'home');

  return (
    <main>
      <p>{t('app.tagline')}</p>
      <h1>{APP_NAME}</h1>

      <p>
        <A href="/create" class="primary">{t('home.create')}</A>
      </p>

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
          />
        </label>{' '}
        <button type="submit">{t('home.join.submit')}</button>
      </form>
    </main>
  );
}
