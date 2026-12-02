import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Oggi } from '../schermate/Oggi';
import { svuota } from '../test/sqliteFinto';
import { salvaFiltriCalendario } from '../lib/calendarioUnificato';

jest.mock('expo-sqlite', () => require('../test/sqliteFinto'));
jest.mock('../kb/kb.json', () => ({ versione: 'prova', voci: [
  { tipo_voce: 'pratica', id: 'prova', nome: 'Pratica di prova', tradizione: 'yoga', tipo: 'pranayama', stato: 'verificato',
    ambitiConsiglio: ['mente'], focus: ['mente'], daEvitareIn: [], richiedeTrasmissione: false, richiedeIniziazione: false,
    irata: false, fonte: { testo: 'Fonte di prova' } },
  { tipo_voce: 'etichetta_stato', id: 'stato-a', nome: 'Stato A', stato: 'verificato' },
  { tipo_voce: 'etichetta_stato', id: 'stato-b', nome: 'Stato B', stato: 'verificato' }
] }));

beforeEach(svuota);

it('al ritorno dal calendario aggiorna la lettura ai filtri salvati senza generare consigli personali', async () => {
  const rete = jest.fn(async (_url, init) => {
    const r = JSON.parse(init.body);
    return { ok: true, status: 200, json: async () => ({ versione: 2, tipo: 'lettura_giorno', testo: 'Lettura pubblica prima dei filtri.', fonteIds: [r.fatti[0].id] }) };
  });
  globalThis.fetch = rete as unknown as typeof fetch;
  const vista = await render(<Oggi adesso={new Date('2026-11-01T09:00:00')} />);
  await screen.findByText('Lettura pubblica prima dei filtri.');
  await salvaFiltriCalendario([]);
  await vista.rerender(<Oggi adesso={new Date('2026-11-01T09:01:00')} />);
  expect(await screen.findByText(/Nessun calendario attivo per la lettura di oggi/)).toBeOnTheScreen();
  expect(rete).toHaveBeenCalledTimes(1);
});

// La lettura pubblica risponde subito; la sintonia resta sospesa finché il test non la sblocca.
function reteSospesa() {
  const attese: Array<() => void> = [];
  const rete = jest.fn((_url: unknown, init: { body: string }) => {
    const r = JSON.parse(init.body);
    if (r.tipo === 'lettura_giorno') return Promise.resolve({ ok: true, status: 200, json: async () => ({ versione: 2, tipo: 'lettura_giorno', testo: 'Lettura pubblica di prova.', fonteIds: [r.fatti[0].id] }) });
    return new Promise(ok => attese.push(() => ok({ ok: true, status: 200, json: async () => ({ versione: 2, tipo: 'sintonia', confermaId: r.confermaId,
      proposte: { corpo: null, mente: { testo: 'Una proposta di prova.', praticaIds: ['prova'] }, spirituale: null } }) })));
  });
  globalThis.fetch = rete as unknown as typeof fetch;
  const personali = () => rete.mock.calls.map(([, init]) => JSON.parse(init.body)).filter(r => r.tipo === 'sintonia');
  return { personali, rispondi: () => attese.forEach(a => a()), attese };
}

// fireEvent.press attende la Promise del gestore: con la rete sospesa la conferma parte senza attesa,
// e i turni passano fuori da act, così le chiamate act non si sovrappongono.
const turni = async (n = 20) => { for (let i = 0; i < n; i++) await new Promise(r => setTimeout(r, 0)); };

describe('confini della conferma nella Home', () => {
  it('un doppio tocco produce una sola richiesta e la bozza cambiata nel frattempo resta bozza', async () => {
    const { personali, rispondi } = reteSospesa();
    await render(<Oggi adesso={new Date('2026-11-01T09:00:00')} />);
    await screen.findByText(/Le proposte arrivano dopo la conferma/);
    await fireEvent.press(screen.getByRole('button', { name: 'Stato A' }));
    const prima = fireEvent.press(screen.getByRole('button', { name: 'Conferma la sintonia' }));
    await turni();
    const seconda = fireEvent.press(screen.getByRole('button', { name: 'Conferma la sintonia' }));
    await turni();
    expect(personali()).toHaveLength(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Stato B' }));
    await act(async () => { rispondi(); await Promise.all([prima, seconda]); });
    await fireEvent.press(await screen.findByRole('tab', { name: 'Mente' }));
    expect(await screen.findByText('Una proposta di prova.')).toBeOnTheScreen();
    expect(personali()).toHaveLength(1);
    expect(personali()[0].selezioni.stati.map((e: { id: string }) => e.id)).toEqual(['stato-a']);
    expect(screen.getByText('Riferito alla sintonia precedente')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Stato B' })).toBeSelected();
  });

  it('una risposta arrivata nella nuova giornata non compare nel giorno nuovo e la conferma resta disponibile', async () => {
    const { personali, rispondi } = reteSospesa();
    const vista = await render(<Oggi adesso={new Date('2026-11-01T23:59:00')} />);
    await screen.findByText(/Le proposte arrivano dopo la conferma/);
    const conferma = fireEvent.press(screen.getByRole('button', { name: 'Conferma la sintonia' }));
    await turni();
    expect(personali()).toHaveLength(1);
    await vista.rerender(<Oggi adesso={new Date('2026-11-02T00:01:00')} />);
    await act(async () => { rispondi(); await conferma; });
    await fireEvent.press(await screen.findByRole('tab', { name: 'Mente' }));
    expect(await screen.findByText(/Le proposte arrivano dopo la conferma/)).toBeOnTheScreen();
    expect(screen.queryByText('Una proposta di prova.')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Conferma la sintonia' })).toBeEnabled());
  });
});
it('attende la conferma anche senza selezioni e alla riapertura ritrova il consiglio senza generarlo', async () => {
  const rete = jest.fn(async (_url, init) => {
    const r = JSON.parse(init.body);
    return { ok: true, status: 200, json: async () => r.tipo === 'sintonia'
      ? { versione: 2, tipo: 'sintonia', confermaId: r.confermaId, proposte: { corpo: null, mente: { testo: 'Una proposta di prova.', praticaIds: ['prova'] }, spirituale: null } }
      : r.tipo === 'lettura_giorno' ? { versione: 2, tipo: 'lettura_giorno', testo: 'Lettura pubblica di prova.', fonteIds: [r.fatti[0].id] }
      : { testo: 'Vecchio consiglio automatico.', praticaIds: ['prova'] }
    };
  });
  globalThis.fetch = rete as unknown as typeof fetch;
  const personali = () => rete.mock.calls.filter(([, init]) => JSON.parse(init.body).tipo !== 'lettura_giorno');
  const prima = await render(<Oggi adesso={new Date('2026-11-01T09:00:00')} />);
  await waitFor(() => expect(rete).toHaveBeenCalled());
  expect(personali()).toHaveLength(0);
  await fireEvent.press(await screen.findByRole('button', { name: 'Conferma la sintonia' }));
  await fireEvent.press(await screen.findByRole('tab', { name: 'Mente' }));
  expect(await screen.findByText('Una proposta di prova.')).toBeOnTheScreen();
  expect(personali()).toHaveLength(1);
  await prima.unmount();
  await render(<Oggi adesso={new Date('2026-11-01T09:05:00')} />);
  await fireEvent.press(await screen.findByRole('tab', { name: 'Mente' }));
  expect(await screen.findByText('Una proposta di prova.')).toBeOnTheScreen();
  expect(personali()).toHaveLength(1);
});

it('una rilettura lenta non sovrascrive una nuova conferma completata', async () => {
 const {attese,rispondi} = reteSospesa();
 const vista = await render(<Oggi adesso={new Date('2026-11-01T09:00:00')} />);
 await screen.findByText(/Le proposte arrivano dopo la conferma/);
 await fireEvent.press(screen.getByRole('button', {name:'Stato A'}));
 const prima=fireEvent.press(screen.getByRole('button',{name:'Conferma la sintonia'}));
 await turni();
 await act(async()=>{rispondi();await prima;});
 const SQLite = require('expo-sqlite');
 const reale=SQLite.openDatabaseAsync;
 let ferma=true;
 let arrivata!:()=>void;
 const entra=new Promise<void>(r=>{arrivata=r});
 let libera!:()=>void;
 const blocco=new Promise<void>(r=>{libera=r});
 const spia=jest.spyOn(SQLite,'openDatabaseAsync').mockImplementation(async(...args:unknown[])=>{
  const db=await reale(...args);
  return {...db,getFirstAsync:async(sql:string,...p:unknown[])=>{
   const r=await db.getFirstAsync(sql,...p);
   if(ferma && sql.includes('FROM sintonia WHERE')){ferma=false;arrivata();await blocco;}
   return r;
  }};
 });
 try{
  await vista.rerender(<Oggi adesso={new Date('2026-11-01T09:05:00')} />);
  await entra;
  await fireEvent.press(screen.getByRole('button', {name:'Stato B'}));
  const seconda=fireEvent.press(screen.getByRole('button',{name:'Conferma la sintonia'}));
  await turni();
  expect(attese.length).toBe(2);
  await act(async()=>{rispondi();await seconda;});
  expect(screen.queryByText('Riferito alla sintonia precedente')).toBeNull();
  await act(async()=>{libera();await turni();});
  expect(screen.queryByText('Riferito alla sintonia precedente')).toBeNull();
 }finally{libera();spia.mockRestore();}
});
