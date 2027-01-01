import { useEffect, useState } from 'react';
import { Button } from '../../components/Button';
import buttonStyles from '../../components/Button.module.css';
import { bouquetBox } from '../../lib/flora';
import { inWords } from './blooms';

export type Recap = {
  /** Such as "December 28 to January 3" */
  title: string;
  blooms: number;
  /** The bouquet, as SVG text from flora.ts */
  drawing: string;
  fileName: string;
};

const width = 1080;
const height = 1350;

/**
 * Draws the picture on this device. Nothing is uploaded. It has flowers, a number and dates,
 * but no habit names, so it can be shown to others.
 */
async function drawPicture({ title, blooms, drawing, fileName }: Recap) {
  const box = bouquetBox;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${box.width * 4}" height="${box.height * 4}" viewBox="${box.x} ${box.y} ${box.width} ${box.height}" fill="none">${drawing}</svg>`;
  const bouquet = new Image();
  bouquet.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  await Promise.all([
    bouquet.decode(),
    document.fonts.load('60px "Sorts Mill Goudy"'),
    document.fonts.load('60px "La Belle Aurore"'),
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const paint = canvas.getContext('2d');
  if (!paint) throw new Error('This browser cannot draw pictures');
  paint.fillStyle = '#f5efe2';
  paint.fillRect(0, 0, width, height);
  paint.strokeStyle = '#a58e5b';
  paint.lineWidth = 2;
  paint.strokeRect(44, 44, width - 88, height - 88);
  paint.strokeRect(56, 56, width - 112, height - 112);
  const high = 880;
  const wide = (high * box.width) / box.height;
  paint.drawImage(bouquet, (width - wide) / 2, 210, wide, high);

  paint.textAlign = 'center';
  const write = (text: string, y: number, font: string, color: string) => {
    paint.font = font;
    paint.fillStyle = color;
    paint.fillText(text, width / 2, y);
  };
  write(title, 168, '64px "Sorts Mill Goudy", serif', '#33462f');
  write(inWords(blooms), 1176, '68px "La Belle Aurore", cursive', '#7a3c49');
  write('Becoming Juli', 1250, '36px "Sorts Mill Goudy", serif', '#46543f');

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('The picture came out empty');
  return new File([blob], `${fileName}.png`, { type: 'image/png' });
}

/**
 * On a phone this opens the share sheet, which can save to Photos. On a computer it downloads.
 * The picture is drawn beforehand, because an iPhone only shares right after a tap.
 */
export function SavePicture({ title, blooms, drawing, fileName }: Recap) {
  const [picture, setPicture] = useState<{ file: File; url: string }>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let url = '';
    let closed = false;
    drawPicture({ title, blooms, drawing, fileName }).then(
      (file) => {
        if (closed) return;
        url = URL.createObjectURL(file);
        setPicture({ file, url });
        setFailed(false);
      },
      () => !closed && setFailed(true),
    );
    return () => {
      closed = true;
      URL.revokeObjectURL(url); // the browser keeps the picture in memory until then
    };
  }, [title, blooms, drawing, fileName]);

  async function share(file: File) {
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      // Closing the share sheet also ends up here, and is not a problem.
      if (!(error instanceof DOMException && error.name === 'AbortError')) setFailed(true);
    }
  }

  const isPhone = window.matchMedia?.('(pointer: coarse)').matches;
  return (
    <>
      {picture && isPhone && navigator.canShare?.({ files: [picture.file] }) ? (
        <Button onClick={() => void share(picture.file)}>Save as a picture</Button>
      ) : (
        picture && (
          <a href={picture.url} download={picture.file.name} className={buttonStyles.main}>
            Save as a picture
          </a>
        )
      )}
      {failed && <p role="alert">The picture could not be saved. You can take a screenshot instead.</p>}
    </>
  );
}
