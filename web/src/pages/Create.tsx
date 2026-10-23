import { useNavigate } from '@solidjs/router';
import { createEffect, createResource, createSignal, For, on, Show } from 'solid-js';
import { api, unwrap } from '../api/client';
import { TITLES } from '../assets/titles';
import { ErrorMessage } from '../components/ErrorMessage';
import { Title } from '../components/Title';
import { language, t } from '../i18n';
import { saveToken } from '../session/tokens';
import { useTheme } from '../theme';

export function Create() {
  const navigate = useNavigate();
  useTheme(() => 'create');
  const [nickname, setNickname] = createSignal('');
  const [region, setRegion] = createSignal(language().split('-')[1] ?? 'US');
  const [providers, setProviders] = createSignal<number[]>([]);
  const [kidsMode, setKidsMode] = createSignal(false);
  const [shuffle, setShuffle] = createSignal(false);
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal<unknown>();

  const [regions] = createResource(() => unwrap(api.GET('/catalog/regions')));
  const [services] = createResource(region, (r) =>
    unwrap(api.GET('/catalog/providers', { params: { query: { region: r } } })),
  );
  const kidsAvailable = () => regions()?.find((r) => r.code === region())?.kidsMode ?? false;

  // Services and Kids Mode are per region, so a new region starts clean.
  createEffect(
    on(region, () => {
      setProviders([]);
      setKidsMode(false);
    }, { defer: true }),
  );

  const toggleProvider = (id: number, on: boolean) =>
    setProviders((all) => (on ? [...all, id] : all.filter((p) => p !== id)));

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      const created = await unwrap(
        api.POST('/sessions', {
          body: {
            nickname: nickname().trim(),
            language: language(),
            settings: { region: region(), providers: providers(), kidsMode: kidsMode(), shuffle: shuffle() },
          },
        }),
      );
      saveToken(created.session.code, created.token);
      navigate(`/${created.session.code}`);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  return (
    <Show when={regions() && services()} fallback={<div>no service</div>}>
    <main>
      <Title text={t('create.title')} art={TITLES.create} />
      <form onSubmit={submit}>
        <p>
          <label>
            {t('create.nickname')}{' '}
            <input value={nickname()} onInput={(e) => setNickname(e.currentTarget.value)} required maxLength={24} />
          </label>
        </p>

        <p>
          <label>
            {t('create.region')}{' '}
            <Show when={regions()} fallback={<div>Could not load regions</div>}>
            <select value={region()} onChange={(e) => setRegion(e.currentTarget.value)}>
                <For each={regions()}>
                  {(r) => (
                    <option value={r.code} selected={r.code === region()}>
                      {r.name}
                    </option>
                  )}
                </For>
            </select>
            </Show>
          </label>
        </p>

        <fieldset>
          <legend>{t('create.services')}</legend>
          <Show when={!services.loading} fallback={<p>{t('common.loading')}</p>}>
            <Show when={services()?.length} fallback={<p>{t('create.services.empty')}</p>}>
              <For each={services()}>
                {(service) => (
                  <label>
                    <input
                      type="checkbox"
                      checked={providers().includes(service.id)}
                      onChange={(e) => toggleProvider(service.id, e.currentTarget.checked)}
                    />{' '}
                    {service.name}
                    <br />
                  </label>
                )}
              </For>
            </Show>
          </Show>
        </fieldset>

        <fieldset disabled={!kidsAvailable()}>
          <legend>{t('create.kids')}</legend>
          <label>
            <input type="radio" name="kids" checked={kidsMode()} onChange={() => setKidsMode(true)} /> {t('create.yes')}
          </label>{' '}
          <label>
            <input type="radio" name="kids" checked={!kidsMode()} onChange={() => setKidsMode(false)} /> {t('create.no')}
          </label>
          <Show when={regions() && !kidsAvailable()}>
            <p>{t('create.kids.unavailable')}</p>
          </Show>
        </fieldset>

        <p>
          <label>
            <input type="checkbox" checked={shuffle()} onChange={(e) => setShuffle(e.currentTarget.checked)} />{' '}
            {t('create.shuffle')}
          </label>
        </p>

        <Show when={error()}>{(err) => <ErrorMessage error={err()} />}</Show>

        <button type="submit" disabled={busy() || providers().length === 0}>
          {busy() ? t('common.loading') : t('create.submit')}
        </button>
      </form>
    </main>;
    </Show>)
}
