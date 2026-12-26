jest.mock('expo-sqlite', () => require('../test/sqliteFinto'));
jest.mock('../contenuti/come-l-ho-fatto.generated.html', () => 1);
jest.mock('expo-asset', () => ({ Asset: { fromModule: () => ({ localUri: 'file:///story.html', downloadAsync: async () => {} }) } }));

import { fireEvent, render, screen } from '@testing-library/react-native';
import { useRouter } from 'expo-router';
import { Impostazioni } from '../schermate/Impostazioni';
import { svuota } from '../test/sqliteFinto';

beforeEach(() => svuota());

it('apre dalle impostazioni il racconto originale con immagini disponibili offline', async () => {
  const push = jest.fn();
  (useRouter as jest.Mock).mockReturnValue({ push, back: jest.fn() });
  const vista = await render(<Impostazioni oggi={new Date(2026, 9, 29)} />);
  await screen.findByText('Impostazioni');
  await fireEvent.press(screen.getByRole('button', { name: 'Come l’ho fatto' }));
  expect(push).toHaveBeenCalledWith('/come-l-ho-fatto');
  await vista.unmount();
  const { ComeLHoFatto } = require('../schermate/ComeLHoFatto');
  await render(<ComeLHoFatto />);
  expect((await screen.findByTestId('webview')).props.source.uri).toBe('file:///story.html');
  const html = require('node:fs').readFileSync(require('node:path').resolve(__dirname, '../contenuti/come-l-ho-fatto.generated.html'), 'utf8') as string;
  expect(html).toContain('It began with a horse');
  expect(html).toContain('Technical architecture');
  expect(html).not.toContain('<summary>SIL OPEN FONT LICENSE');
  expect(html).toContain('data:image/');
  expect(html).not.toMatch(/<img[^>]+src="https?:/);
  expect(screen.getByTestId('webview')).toHaveProp('javaScriptEnabled', false);
});
