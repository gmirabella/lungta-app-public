import { forwardRef, useState, type ComponentRef } from 'react';
import { Pressable, type PressableProps } from 'react-native';
import { organica as o } from './organica/tokens';

// Il focus nativo segue Tab / frecce e Invio, senza intercettare la digitazione.
// L'outline non occupa spazio: il layout e l'aspetto touch restano invariati.
export const PulsanteTastiera = forwardRef<ComponentRef<typeof Pressable>, PressableProps>(function PulsanteTastiera(
  { style, onFocus, onBlur, disabled, focusable, ...props }, ref
) {
  const [aFuoco, setAFuoco] = useState(false);
  return <Pressable {...props} ref={ref} disabled={disabled} focusable={!disabled && focusable !== false}
    onFocus={evento => { setAFuoco(true); onFocus?.(evento); }}
    onBlur={evento => { setAFuoco(false); onBlur?.(evento); }}
    style={stato => [typeof style === 'function' ? style(stato) : style, {
      outlineWidth: aFuoco && !disabled ? 2 : 0, outlineColor: o.inchiostro, outlineOffset: 2,
    }]} />;
});
