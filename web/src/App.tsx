import { A, Route, Router, type RouteSectionProps } from '@solidjs/router';
import { TITLES } from './assets/titles';
import { LanguagePicker } from './components/LanguagePicker';
import { Title } from './components/Title';
import { setHeaderSlot } from './headerSlot';
import { t } from './i18n';
import { Create } from './pages/Create';
import { Home } from './pages/Home';
import { SessionPage } from './pages/SessionPage';
import { useTheme } from './theme';
import styles from './App.module.css'

function Layout(props: RouteSectionProps) {
  return (
    <>
      <header class={styles['app-header']}>
        <LanguagePicker />
        <div ref={setHeaderSlot} class={styles['app-header-actions']} />
      </header>
      {props.children}
    </>
  );
}

function NotFound() {
  useTheme(() => 'e404');
  return (
    <main>
      <Title text={t('notFound.title')} art={TITLES.e404} />
      <A href="/" class="primary">{t('common.backHome')}</A>
    </main>
  );
}

export function App() {
  return (
    <Router root={Layout}>
      <Route path="/" component={Home} />
      <Route path="/create" component={Create} />
      <Route path="/:code" component={SessionPage} matchFilters={{ code: /^[A-Za-z]{4}$/ }} />
      <Route path="*" component={NotFound} />
    </Router>
  );
}
