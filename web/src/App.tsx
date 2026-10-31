import { Route, Router } from '@solidjs/router';
import { Layout } from './components/Layout';
import { Create } from './pages/Create';
import { Home } from './pages/Home';
import { NotFound } from './pages/NotFound';
import { SessionPage } from './pages/SessionPage';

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
