import { forwardRef, type ComponentRef } from 'react';
import { TextInput, type TextInputProps } from 'react-native';

// Su schermi corti Android non deve sostituire la pagina con l'editor a tutto schermo.
export const CampoTesto = forwardRef<ComponentRef<typeof TextInput>, TextInputProps>(function CampoTesto(
  { style, disableFullscreenUI = true, ...props }, ref
) {
  return <TextInput {...props} ref={ref} disableFullscreenUI={disableFullscreenUI}
    style={[{ minHeight: 48 }, style]} />;
});
