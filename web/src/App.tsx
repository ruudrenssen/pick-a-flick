import { Route, Router } from '@solidjs/router';
import { APP_NAME } from './config';

function Home() {
  return (
    <main>
      <h1>{APP_NAME}</h1>
    </main>
  );
}

export function App() {
  return (
    <Router>
      <Route path="/" component={Home} />
    </Router>
  );
}
