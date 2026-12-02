import * as ReactNative from 'react-native';
import { renderHook } from '@testing-library/react-native';
import { useTema } from '../ui/tema';

it('mantiene il fondo blu elettrico anche quando il telefono usa il tema chiaro', async () => {
  const sistema = jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue('light');
  try {
    const { result, rerender } = await renderHook(() => useTema());
    expect(result.current.fondo).toBe('#1B36A6');
    sistema.mockReturnValue('dark');
    await rerender(undefined);
    expect(result.current.fondo).toBe('#1B36A6');
  } finally {
    sistema.mockRestore();
  }
});
