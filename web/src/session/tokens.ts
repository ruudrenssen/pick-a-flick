// Member tokens per Session Code, kept on this device so a refresh or a
// reopened tab rejoins the same Session. Sessions expire after 12 hours.
const key = (code: string) => `pick-a-flick:session:${code.toUpperCase()}`;

export function getToken(code: string): string | null {
  try {
    return localStorage.getItem(key(code));
  } catch {
    return null;
  }
}

export function saveToken(code: string, token: string): void {
  try {
    localStorage.setItem(key(code), token);
  } catch {
    // Without storage the Session still works until the page reloads.
  }
}

export function forgetToken(code: string): void {
  try {
    localStorage.removeItem(key(code));
  } catch {
    // Nothing stored, nothing to forget.
  }
}
