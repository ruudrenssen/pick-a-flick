import type { RouteSectionProps } from '@solidjs/router';
import { setHeaderSlot } from '../headerSlot';
import { LanguagePicker } from './LanguagePicker';
import styles from './Layout.module.css'

/** Every screen, below the app header with the language picker and the screen's own actions. */
export function Layout(props: RouteSectionProps) {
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
