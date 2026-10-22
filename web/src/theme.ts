// Every screen is its own movie poster; its theme swaps the accent and ink
// colours defined in styles/tokens.css. Pages call useTheme, and the latest
// one wins, so nothing needs to reset it.
import { createEffect } from 'solid-js';

export type Theme = 'home' | 'create' | 'join' | 'vote' | 'nomatch' | 'e401' | 'e404' | 'e408' | 'e500';

export function useTheme(theme: () => Theme): void {
  createEffect(() => {
    document.body.dataset.theme = theme();
  });
}
