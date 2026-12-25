import { ICONS } from '../icons.js';

export function Icon({ name, size = 16, strokeWidth = 1.7, ...rest }) {
  const Glyph = ICONS[name];
  return <Glyph size={size} strokeWidth={strokeWidth} aria-hidden="true" {...rest} />;
}
