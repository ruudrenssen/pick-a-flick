import { Show } from 'solid-js';
import { readableLogoUrl, type Movie } from '../api/client';
import { t } from '../i18n';
import { Credits } from './Credits';
import { Facts } from './Facts';
import styles from './MovieCard.module.css';
import { StarRating } from './StarRating';
import { StreamingServices } from './StreamingServices';

/**
 * A movie's details; `poster={false}` when the screen already shows the poster
 * as its artwork, `facts={false}` when the screen shows the facts elsewhere,
 * `services` to show which of the Session's streaming services it is on.
 */
export function MovieCard(props: { movie: Movie; poster?: boolean; facts?: boolean; services?: boolean }) {
  return (
    <article class={styles['movie-card']}>
      <Show when={props.facts !== false}>
        <Facts movie={props.movie} />
      </Show>

      <Show when={props.poster !== false && props.movie.posterUrl}>
        {(url) => <img src={url()} alt={t('movie.poster', { title: props.movie.title })} width="250" />}
      </Show>

      <div class={styles['movie-card-rating']}>
        <StarRating value={props.movie.voteAverage} />
      </div>

      <h2 class={styles['movie-card-title']}>
        <Show when={props.movie.logoUrl} fallback={props.movie.title}>
          {/* CORS like logoColours, so both share one cached copy the canvas can read. */}
          {(logo) => <img src={readableLogoUrl(logo())} alt={props.movie.title} crossorigin="anonymous" />}
        </Show>
      </h2>

      <Show when={props.services}>
        <StreamingServices services={props.movie.services} />
      </Show>

      <Show when={props.movie.genres.length > 0}>
        <p class={styles['movie-card-genres']}>{props.movie.genres.join(', ')}</p>
      </Show>

      <p class={styles['movie-card-overview']}>{props.movie.overview}</p>

      <Credits credits={props.movie.credits} />
    </article>
  );
}
