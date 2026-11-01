import type { JSX } from 'solid-js';
import styles from './Notice.module.css';

/** A message in a box coloured by its kind: red for an error, amber for a warning. */
export function Notice(props: { kind: 'error' | 'warning'; role?: 'alert' | 'status'; children: JSX.Element }) {
  return (
    <p role={props.role} class={styles['notice']} data-kind={props.kind}>
      {props.children}
    </p>
  );
}
