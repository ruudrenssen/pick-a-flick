import { createSignal } from 'solid-js';

/** The app header's spot for a screen's own actions, such as Leave session, next to the language picker. */
export const [headerSlot, setHeaderSlot] = createSignal<HTMLElement>();
