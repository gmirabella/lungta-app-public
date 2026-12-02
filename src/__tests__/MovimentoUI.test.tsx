import { Text } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { MOVIMENTO } from '../ui/movimento/costanti';
import { Livello, SchermoMovimento } from '../ui/movimento/SchermoMovimento';
import { Particelle } from '../ui/movimento/Particelle';
import { LunaTattile } from '../ui/movimento/LunaTattile';

it('lo schermo con parallasse mostra testata e contenuto', async () => {
  await render(
    <SchermoMovimento testata={<Livello fattore={0.5}><Text>testata</Text></Livello>}>
      <Text>contenuto</Text>
    </SchermoMovimento>
  );
  expect(screen.getByText('testata')).toBeOnTheScreen();
  expect(screen.getByText('contenuto')).toBeOnTheScreen();
});

it('disegna il pulviscolo attorno alla luna senza esporlo all\'accessibilità', async () => {
  await render(<Particelle seme={1} />);
  expect(screen.getAllByTestId('particella', { includeHiddenElements: true })).toHaveLength(MOVIMENTO.particelle.numero);
});

it('la luna tattile resta descritta come immagine e risponde al tocco', async () => {
  await render(<LunaTattile elongazione={200} />);
  const luna = screen.getByLabelText('Luna calante');
  expect(luna).toBeOnTheScreen();
  await fireEvent.press(screen.getByTestId('luna-tattile'));
});
