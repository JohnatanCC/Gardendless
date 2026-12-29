import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react';
import { seedFrom } from '@/core/random';
import { ICONS, type IconName } from './art/icons';
import { PlaqueFace, PlaqueSide } from './art/Plaque';
import { THEMES, type ThemeName } from './art/theme';
import { useSize } from './useSize';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Dá forma à placa. Botões com o mesmo nome saem iguais. */
  name: string;
  theme: ThemeName;
  icon?: IconName;
  /** Botão menor, da barra de cima. */
  small?: boolean;
  children?: ReactNode;
}

/** Botão gordinho com relevo. O desenho é feito na hora, no tamanho do texto. */
export function WoodButton({ name, theme, icon, small, children, className = '', ...rest }: Props) {
  const [face, { width, height }] = useSize<HTMLSpanElement>();
  const plaque = { width, height, theme: THEMES[theme], seed: seedFrom(name) };
  return (
    <button
      type="button"
      className={`wood-button ${small ? 'wood-button--small' : ''} ${className}`}
      style={{ '--text': THEMES[theme].text } as CSSProperties}
      {...rest}
    >
      <span className="wood-button__art" aria-hidden="true">
        <PlaqueSide {...plaque} />
      </span>
      <span className="wood-button__face" ref={face}>
        <span className="wood-button__art" aria-hidden="true">
          <PlaqueFace {...plaque} grain={theme === 'wood'} />
        </span>
        {icon && (
          <span className="wood-button__icon" aria-hidden="true">
            {ICONS[icon]}
          </span>
        )}
        {children && <span className="wood-button__label">{children}</span>}
      </span>
    </button>
  );
}
