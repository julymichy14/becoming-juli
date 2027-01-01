import type { ComponentProps } from 'react';
import styles from './Button.module.css';

type Props = ComponentProps<'button'> & { variant?: 'main' | 'quiet' | 'pill' };

export function Button({ variant = 'main', type = 'button', ...rest }: Props) {
  return <button type={type} className={styles[variant]} {...rest} />;
}
