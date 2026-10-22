import { render, screen } from '@solidjs/testing-library';
import { describe, expect, it } from 'vitest';
import { App } from '../src/App';

describe('App', () => {
  it('renders the home page', () => {
    render(() => <App />);
    expect(screen.getByRole('heading', { name: 'Pick a Flick' })).toBeTruthy();
  });
});
