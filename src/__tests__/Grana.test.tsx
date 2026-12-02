import { render, screen } from '@testing-library/react-native';
import { Grana } from '../ui/Grana';

it('estende la texture fino ai bordi del contenitore anziché usare la misura del tassello', async () => {
  await render(<Grana />);
  // Regressione Android: l’immagine ripetuta deve avere dimensioni esplicite,
  // altrimenti può conservare le dimensioni intrinseche del PNG (160 px).
  expect(screen.root).toHaveStyle({ width: '100%', height: '100%' });
});
