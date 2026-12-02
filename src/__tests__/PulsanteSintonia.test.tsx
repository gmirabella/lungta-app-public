import { render, screen } from '@testing-library/react-native';
import { etichetteApprovate } from '@/lib/consiglio';
import { VOCI_KB } from '@/lib/consiglioDelGiorno';
import { PulsanteSintonia } from '@/ui/PulsanteSintonia';
import { profiloPulsante } from '@/ui/sintonia/formePulsanti';

const INCHIOSTRO = '#10234a';
const luminanza = (c: string) => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrasto = (a: string, b: string) => {
  const [x, y] = [luminanza(a), luminanza(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

it('da spento è una pillola crema trasparente; scelto prende il colore della sua sensazione', async () => {
  const ansia = { id: 'stato-ansia', nome: 'Ansia' };
  const { rerender } = await render(<PulsanteSintonia e={ansia} scelta={false} onPress={() => {}} />);
  expect(screen.getByRole('button', { name: 'Ansia' })).toHaveStyle({ backgroundColor: 'rgba(248, 240, 224, 0.14)', borderRadius: 24, minHeight: 48 });
  await rerender(<PulsanteSintonia e={ansia} scelta onPress={() => {}} />);
  expect(screen.getByRole('button', { name: 'Ansia' })).toHaveStyle({ backgroundColor: profiloPulsante('stato-ansia').colore });
  expect(screen.getByText('Ansia')).toHaveStyle({ color: INCHIOSTRO });
});

it('ogni sensazione scelta resta leggibile, e le zone scelte usano la crema', async () => {
  for (const e of etichetteApprovate(VOCI_KB).stati) expect(contrasto(profiloPulsante(e.id).colore, INCHIOSTRO)).toBeGreaterThanOrEqual(4.5);
  await render(<PulsanteSintonia e={{ id: 'zona-testa', nome: 'Testa' }} discreta scelta onPress={() => {}} />);
  expect(screen.getByRole('button', { name: 'Testa' })).toHaveStyle({ backgroundColor: '#fbf4e6' });
});
