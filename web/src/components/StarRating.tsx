import styles from './StarRating.module.css'

interface Props {
    value?: number
}

/** Stars for a 0–10 rating. */
export function stars(value = 0): string {
    if (value >= 8.5) return '★★★★★'
    if (value >= 7.25) return '★★★★'
    if (value >= 5.5) return '★★★'
    if (value >= 3.5) return '★★'
    return '★'
}

// Props are read inside the JSX, never destructured: Solid renders a component once, so a
// destructured value would keep the first movie's stars for every movie after it.
export function StarRating(props: Props) {
    return (<div class={styles['star-rating']}>
        { stars(props.value) }
    </div>)
}
