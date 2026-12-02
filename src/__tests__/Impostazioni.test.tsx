import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

jest.mock('expo-sqlite', () => require('../test/sqliteFinto'));
// Il backup ha i suoi test: qui basta un ripristino finto che chiami dopoRipristino.
jest.mock('../ui/SezioneBackup', () => {
  const { Pressable } = require('react-native');
  return {
    SezioneBackup: ({ dopoRipristino }: { dopoRipristino: () => void }) => (
      <Pressable accessibilityRole="button" accessibilityLabel="ripristino finto" onPress={dopoRipristino} />
    )
  };
});

import { Impostazioni } from '../schermate/Impostazioni';
import * as ciclo from '../lib/ciclo';
import * as impostazioni from '../lib/impostazioni';
import * as luogo from '../lib/luogo';
import { svuota } from '../test/sqliteFinto';

const m = { ciclo, impostazioni };
const oggi = new Date(2026, 9, 29, 9);

beforeEach(() => svuota());

async function apri() {
  await render(<Impostazioni oggi={oggi} />);
  await screen.findByLabelText('Il ciclo è iniziato oggi');
}

it('la spunta registra l\'inizio di oggi e spegne "Sto cercando attivamente"', async () => {
  await m.impostazioni.salvaImpostazioni({ cercandoAttivamente: true });
  await apri();
  expect(screen.getByLabelText('Sto cercando attivamente')).toHaveProp('value', true);

  await fireEvent.press(screen.getByLabelText('Il ciclo è iniziato oggi'));

  await waitFor(async () => expect(await m.ciclo.ultimoInizioCiclo()).toBe('2026-10-29'));
  expect((await m.impostazioni.leggiImpostazioni()).cercandoAttivamente).toBe(false);
  expect(screen.getByLabelText('Sto cercando attivamente')).toHaveProp('value', false);
  expect(screen.getByLabelText('Il ciclo è iniziato oggi')).toBeChecked();
});

it('l\'interruttore si salva', async () => {
  await apri();
  await fireEvent(screen.getByLabelText('Sto cercando attivamente'), 'valueChange', true);
  await waitFor(async () => expect((await m.impostazioni.leggiImpostazioni()).cercandoAttivamente).toBe(true));
});

it('le durate di ciclo e flusso si cambiano di un giorno alla volta', async () => {
  await apri();
  await fireEvent.press(screen.getByLabelText('Durata del ciclo, un giorno in più'));
  await fireEvent.press(screen.getByLabelText('Durata del flusso, un giorno in meno'));
  await waitFor(async () => {
    const i = await m.impostazioni.leggiImpostazioni();
    expect(i.durataCiclo).toBe(29);
    expect(i.durataFlusso).toBe(4);
  });
  expect(screen.getByText('29 giorni')).toBeOnTheScreen();
});

it('una tradizione spenta esce dalle tradizioni attive', async () => {
  await apri();
  await fireEvent(screen.getByLabelText('Jung'), 'valueChange', false);
  await waitFor(async () =>
    expect((await m.impostazioni.leggiImpostazioni()).tradizioniAttive).not.toContain('jung')
  );
});

it('il tema del corso di yoga parte vuoto, si salva mentre si scrive e si ritrova', async () => {
  await apri();
  const campo = screen.getByLabelText('Tema del corso di yoga');
  expect(campo.props.value).toBe('');
  await fireEvent.changeText(campo, 'Un tema di prova');
  await waitFor(async () => expect((await m.impostazioni.leggiImpostazioni()).temaCorsoYoga).toBe('Un tema di prova'));
});

it('dopo un ripristino il campo del tema mostra il valore ripristinato', async () => {
  await apri();
  await fireEvent.changeText(screen.getByLabelText('Tema del corso di yoga'), 'Scritto prima');
  await waitFor(async () => expect((await m.impostazioni.leggiImpostazioni()).temaCorsoYoga).toBe('Scritto prima'));
  await m.impostazioni.salvaImpostazioni({ temaCorsoYoga: 'Dal backup' });
  await fireEvent.press(screen.getByRole('button', { name: 'ripristino finto' }));
  await waitFor(() => expect(screen.getByLabelText('Tema del corso di yoga').props.value).toBe('Dal backup'));
});

it('interruttori e testo si salvano in fila, senza scritture sovrapposte', async () => {
  const vera = m.impostazioni.salvaImpostazioni;
  let inCorso = 0;
  let massimo = 0;
  const spia = jest.spyOn(m.impostazioni, 'salvaImpostazioni').mockImplementation(async modifiche => {
    massimo = Math.max(massimo, ++inCorso);
    await new Promise(r => setTimeout(r, 20));
    try {
      return await vera(modifiche);
    } finally {
      inCorso--;
    }
  });
  await apri();
  await fireEvent.changeText(screen.getByLabelText('Tema del corso di yoga'), 'Tema');
  await fireEvent(screen.getByLabelText('Sto cercando attivamente'), 'valueChange', true);
  await waitFor(async () => {
    const v = await vera({});
    expect(v.temaCorsoYoga).toBe('Tema');
    expect(v.cercandoAttivamente).toBe(true);
  });
  expect(massimo).toBe(1);
  spia.mockRestore();
});

it('non mostra mai il numero del giorno del ciclo né il nome della fase', async () => {
  await m.ciclo.segnaInizioCiclo('2026-10-19');
  await apri();
  const testi = JSON.stringify(screen.toJSON());
  expect(testi).not.toMatch(/mestrual|follicolar|ovulator|luteal|giorno 11|11° giorno/i);
});


it('corregge l’ultimo inizio, conserva lo storico e ritrova la data alla riapertura', async () => {
  await m.ciclo.segnaInizioCiclo('2026-09-25');
  await m.ciclo.segnaInizioCiclo('2026-10-29');
  await m.impostazioni.salvaImpostazioni({ cercandoAttivamente: true });
  await apri();
  expect(screen.getByLabelText('Ultimo inizio del ciclo (YYYY-MM-DD)')).toHaveProp('value', '2026-10-29');
  await fireEvent.changeText(screen.getByLabelText('Ultimo inizio del ciclo (YYYY-MM-DD)'), '2026-10-26');
  await fireEvent.press(screen.getByRole('button', { name: 'Salva data del ciclo' }));
  await waitFor(async () => expect(await m.ciclo.ultimoInizioCiclo()).toBe('2026-10-26'));
  expect((await m.impostazioni.leggiImpostazioni()).cercandoAttivamente).toBe(true);
  const db = await require('../lib/connessione').connessioneCiclo();
  expect(await db.getAllAsync('SELECT data FROM inizio_ciclo ORDER BY data')).toEqual([
    { data: '2026-09-25' }, { data: '2026-10-26' }
  ]);
  expect(screen.getByLabelText('Il ciclo è iniziato oggi')).not.toBeChecked();
  await screen.unmount();
  await apri();
  expect(screen.getByLabelText('Ultimo inizio del ciclo (YYYY-MM-DD)')).toHaveProp('value', '2026-10-26');
});


it('un errore di scrittura lascia la data compilata e permette di riprovare', async () => {
  await m.ciclo.segnaInizioCiclo('2026-10-29');
  await apri();
  const db = await require('../lib/connessione').connessioneCiclo();
  await db.execAsync("CREATE TEMP TRIGGER rifiuta_correzione BEFORE UPDATE ON inizio_ciclo BEGIN SELECT RAISE(ABORT, 'scrittura non disponibile'); END;");
  try {
    await fireEvent.changeText(screen.getByLabelText('Ultimo inizio del ciclo (YYYY-MM-DD)'), '2026-10-26');
    await fireEvent.press(screen.getByRole('button', { name: 'Salva data del ciclo' }));
    await screen.findByText('La data non è stata salvata. Puoi riprovare.');
    expect(screen.getByLabelText('Ultimo inizio del ciclo (YYYY-MM-DD)')).toHaveProp('value', '2026-10-26');
    expect(await m.ciclo.ultimoInizioCiclo()).toBe('2026-10-29');
  } finally {
    await db.execAsync('DROP TRIGGER rifiuta_correzione');
  }
  await fireEvent.press(screen.getByRole('button', { name: 'Salva data del ciclo' }));
  await screen.findByText('Data salvata.');
  expect(await m.ciclo.ultimoInizioCiclo()).toBe('2026-10-26');
});

it('dopo un ripristino rilegge anche la data del ciclo', async () => {
  await m.ciclo.segnaInizioCiclo('2026-10-29');
  await apri();
  await m.ciclo.correggiUltimoInizioCiclo('2026-10-26', '2026-10-29');
  await fireEvent.press(screen.getByRole('button', { name: 'ripristino finto' }));
  await waitFor(() => expect(screen.getByLabelText('Ultimo inizio del ciclo (YYYY-MM-DD)')).toHaveProp('value', '2026-10-26'));
  expect(screen.getByLabelText('Il ciclo è iniziato oggi')).not.toBeChecked();
});

describe('luogo dei calendari', () => {
  it('mostra Milano, salva un luogo valido e lo ritrova riaprendo', async () => {
    await apri();
    expect(await screen.findByDisplayValue('Milano')).toBeOnTheScreen();
    expect(screen.getByLabelText('Fuso orario del luogo')).toHaveProp('value', 'Europe/Rome');
    await fireEvent.changeText(screen.getByLabelText('Nome del luogo'), 'Torino');
    await fireEvent.changeText(screen.getByLabelText('Latitudine del luogo'), '45,07');
    await fireEvent.changeText(screen.getByLabelText('Longitudine del luogo'), '7,69');
    await fireEvent.press(screen.getByLabelText('Salva luogo'));
    await screen.findByText('Luogo salvato.');
    expect(await luogo.luogoCorrente()).toEqual({ nome: 'Torino', latitudine: 45.07, longitudine: 7.69, fuso: 'Europe/Rome' });
    await screen.unmount();
    await apri();
    expect(await screen.findByDisplayValue('Torino')).toBeOnTheScreen();
  });

  it('un fuso non riconosciuto resta nel campo e non sostituisce il luogo salvato', async () => {
    await apri();
    await screen.findByDisplayValue('Milano');
    await fireEvent.changeText(screen.getByLabelText('Fuso orario del luogo'), 'Europa/Milano');
    await fireEvent.press(screen.getByLabelText('Salva luogo'));
    await screen.findByText('Il fuso non è riconosciuto.');
    expect(screen.getByLabelText('Fuso orario del luogo')).toHaveProp('value', 'Europa/Milano');
    expect(await luogo.luogoCorrente()).toEqual(luogo.LUOGO_PREDEFINITO);
  });

  it('dopo un ripristino rilegge il luogo', async () => {
    await apri();
    await screen.findByDisplayValue('Milano');
    await luogo.salvaLuogo({ nome: 'Hong Kong', latitudine: 22.3, longitudine: 114.17, fuso: 'Asia/Hong_Kong' });
    await fireEvent.press(screen.getByRole('button', { name: 'ripristino finto' }));
    expect(await screen.findByDisplayValue('Hong Kong')).toBeOnTheScreen();
  });
});
