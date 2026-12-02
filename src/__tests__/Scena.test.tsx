import { render, screen } from '@testing-library/react-native';
import { Scena } from '../ui/Scena';

it('descrive la fase della luna per chi usa un lettore di schermo', async () => {
  await render(<Scena elongazione={270} />);
  expect(screen.getByRole('image', { name: 'Luna calante' })).toBeOnTheScreen();
});
