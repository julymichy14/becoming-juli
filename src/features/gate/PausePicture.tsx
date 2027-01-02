import { Butterfly } from '../../components/Butterfly';
import { PlantDrawing } from '../../components/Plant';
import styles from './GatePage.module.css';

const lilac = { wing: '#bcaed0', tip: '#f3d0d1', line: '#5c4b7e' };
const yellow = { wing: '#f0d883', tip: '#e3917a', line: '#8e6926' };
const rose = { wing: '#e9b3b8', tip: '#f0d883', line: '#8a4a58' };

/** Where each one sits: across, down, turned, size. */
const butterflies = [
  { colors: lilac, place: 'translate(-58 -118) rotate(-30) scale(1.15)' },
  { colors: yellow, place: 'translate(60 -136) rotate(14) scale(0.95)' },
  { colors: rose, place: 'translate(66 -66) rotate(-48) scale(1.2)' },
  { colors: yellow, place: 'translate(-72 -52) rotate(22) scale(0.7)' },
  { colors: lilac, place: 'translate(40 -22) rotate(10) scale(0.65)' },
];

/** A fern with butterflies around it that sit still: this page is a pause. Only decoration. */
export function PausePicture() {
  return (
    <svg viewBox="-92 -162 184 168" className={styles.picture} fill="none" aria-hidden="true">
      <PlantDrawing kind="fern" stage="bloom" />
      {butterflies.map(({ colors, place }) => (
        <g key={place} transform={place}>
          <Butterfly {...colors} />
        </g>
      ))}
    </svg>
  );
}
