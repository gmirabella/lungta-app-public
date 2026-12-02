import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { TestoEspandibile } from '../ui/TestoEspandibile';

// In Jest non c'è un motore di testo: le righe misurate arrivano con un evento textLayout finto.
const righe = (n: number) => ({ nativeEvent: { lines: Array.from({ length: n }, () => ({ text: 'riga' })) } });

it('oltre 4 righe misurate mostra le prime 4 e "il resto…", che apre il paragrafo sul posto', async () => {
  await render(<TestoEspandibile testo="Un paragrafo">Un paragrafo</TestoEspandibile>);
  await fireEvent(screen.getByTestId('testo-espandibile'), 'textLayout', righe(6));
  expect(screen.getByTestId('testo-espandibile')).toHaveProp('numberOfLines', 4);
  await fireEvent.press(screen.getByRole('button', { name: 'il resto…' }));
  expect(screen.getByTestId('testo-espandibile').props.numberOfLines).toBeUndefined();
  expect(screen.queryByRole('button', { name: 'il resto…' })).toBeNull();
});

it('fino a 4 righe il testo resta intero, senza comando, qualunque sia la sua lunghezza', async () => {
  const lungo = 'Una frase lunga. '.repeat(20);
  await render(<TestoEspandibile testo={lungo}>{lungo}</TestoEspandibile>);
  await fireEvent(screen.getByTestId('testo-espandibile'), 'textLayout', righe(4));
  expect(screen.getByTestId('testo-espandibile').props.numberOfLines).toBeUndefined();
  expect(screen.queryByRole('button', { name: 'il resto…' })).toBeNull();
});

it('il contenuto può contenere link annidati', async () => {
  await render(
    <TestoEspandibile testo="Con un link.">
      Con un <Text accessibilityRole="link">link</Text>.
    </TestoEspandibile>
  );
  expect(screen.getByRole('link', { name: 'link' })).toBeOnTheScreen();
});
