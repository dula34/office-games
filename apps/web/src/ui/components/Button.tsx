import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import styles from './Button.module.css';

type Variant = 'primary' | 'secondary' | 'ghost';

const classFor = (variant: Variant) => `${styles.button} ${styles[variant]}`;

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

export function Button({ variant = 'primary', className, ...rest }: ButtonProps) {
  return <button type="button" className={`${classFor(variant)} ${className ?? ''}`} {...rest} />;
}

interface ButtonLinkProps extends LinkProps {
  variant?: Variant;
  children: ReactNode;
}

export function ButtonLink({ variant = 'primary', className, ...rest }: ButtonLinkProps) {
  return <Link className={`${classFor(variant)} ${className ?? ''}`} {...rest} />;
}
