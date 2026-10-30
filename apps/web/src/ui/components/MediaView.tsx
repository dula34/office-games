import { mediaUrl } from '../../api/playerApi';
import { MelodyButton } from './MelodyButton';
import styles from './MediaView.module.css';

/** Renders question media: SVG images inline, RTTTL melodies behind a play button. */
export function MediaView({ media }: { media: string }) {
  if (media.endsWith('.rtttl')) return <MelodyButton url={mediaUrl(media)} />;
  return <img className={styles.image} src={mediaUrl(media)} alt="" />;
}
