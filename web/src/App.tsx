import { A, Route, Router, type RouteSectionProps } from '@solidjs/router';
import { LanguagePicker } from './components/LanguagePicker';
import { t } from './i18n';
import { Create } from './pages/Create';
import { Home } from './pages/Home';
import { SessionPage } from './pages/SessionPage';
import { useTheme } from './theme';

function Layout(props: RouteSectionProps) {
  return (
    <>
      <header>
        <LanguagePicker />
      </header>
      {props.children}
    </>
  );
}

function NotFound() {
  useTheme(() => 'e404');
  return (
    <main>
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
