import type { ButtonHTMLAttributes } from 'react';
import styles from './Button.module.css';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'main' | 'quiet' };

export function Button({ variant = 'main', type = 'button', ...rest }: Props) {
  return <button type={type} className={styles[variant]} {...rest} />;
}
