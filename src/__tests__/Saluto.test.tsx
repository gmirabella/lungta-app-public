import { render, screen } from '@testing-library/react-native';
import { Saluto } from '../ui/Saluto';

it('il 7 febbraio 2027 mostra il punto solare senza ricorrenze ancora da verificare', async () => {
  await render(<Saluto adesso={new Date(2027, 1, 7, 9)} giornoLunare={1} />);
  expect(screen.queryByText('Losar, capodanno tibetano (anno della Pecora di Fuoco)')).toBeNull();
  expect(screen.queryByText('Māgha Gupta Navarātri')).toBeNull();
  expect(screen.getByText(/^Equinozio di primavera tra \d+ giorni$/)).toBeOnTheScreen();
});

it("in un giorno lunare senza ricorrenza mostra solo il punto solare", async () => {
  await render(<Saluto adesso={new Date(2026, 10, 20, 9)} giornoLunare={11} />);
  expect(screen.getByText(/^Solstizio d'inverno tra \d+ giorni$/)).toBeOnTheScreen();
  expect(screen.queryByTestId('giorno-speciale')).toBeNull();
});
