import styles from './StarRating.module.css'

interface Props {
    value?: number
}

export function StarRating({value}: Props) {
    let stars = '';
    const v = value || 0;

    if (v >= 8.5) {
        stars = '★★★★★'
    } else if (v >= 7.25) {
        stars = '★★★★'
    } else if (v >= 5.5) {
        stars = '★★★'
    } else if (v >= 3.5) {
        stars = '★★'
    } else if (v >= 0) {
        stars = '★'
    }

    return (<div class={styles['star-rating']}>
        { stars }
    </div>)
}