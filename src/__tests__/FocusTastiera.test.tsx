import { fireEvent, render, screen } from '@testing-library/react-native';
import { Bottone } from '../ui/Bottone';

it('rende visibile il focus senza cambiare selezione o eseguire azioni', async () => {
  const azione = jest.fn();
  await render(<Bottone testo="Apri la pratica" onPress={azione} />);
  const pulsante = screen.getByRole('button', { name: 'Apri la pratica' });
  await fireEvent(pulsante, 'focus', {});
  expect(pulsante).toHaveStyle({ outlineWidth: 2 });
  expect(pulsante).toHaveProp('accessibilityState', { selected: false });
  expect(azione).not.toHaveBeenCalled();
  await fireEvent(pulsante, 'blur', {});
  expect(pulsante).toHaveStyle({ outlineWidth: 0 });
});
