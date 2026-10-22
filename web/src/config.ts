/** The product name. It lives here so a rename is one change. */
export const APP_NAME: string = import.meta.env.VITE_APP_NAME ?? 'Pick a Flick';

/** Where the API is reachable from the browser. */
export const API_BASE_URL: string = import.meta.env.VITE_API_BASE_URL ?? '/api';
