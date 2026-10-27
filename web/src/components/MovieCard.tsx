import { Show } from 'solid-js';
import { readableLogoUrl, type Movie } from '../api/client';
import { language, t } from '../i18n';
import { Credits } from './Credits';
import { Facts } from './Facts';
import styles from './MovieCard.module.css';
import { StarRating } from './StarRating';

/** A movie's details; `poster={false}` when the screen already shows the poster as its artwork. */
export function MovieCard(props: { movie: Movie; poster?: boolean }) {
  const released = () =>
    props.movie.releaseDate
      ? new Date(props.movie.releaseDate).toLocaleDateString(language(), { year: 'numeric', month: 'long', day: 'numeric' })
      : null;

  return (
    <article class={styles['movie-card']}>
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

      <Show when={released()}>{(date) => <p>{t('movie.released', { date: date() })}</p>}</Show>

      <Facts movie={props.movie} />

      <p>{props.movie.overview}</p>

      <Credits credits={props.movie.credits} />
    </article>
  );
}
