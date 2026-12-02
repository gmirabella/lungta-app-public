import { rtuTra } from '../lib/rtu';
import { sankrantiTra } from '../lib/vedico';

// Mapping classico ṛtu → rāśi solari: Caraka Saṃhitā, Sūtrasthāna 6 (Tasyāśitīya), tabella "Vidhi vimarśa".
// https://www.carakasamhitaonline.com/index.php?title=Tasyashiteeya_Adhyaya
describe('ṛtu tradizionali', () => {
  it('Śiśira 2026 va dal Makara saṅkrānti al Mīna saṅkrānti', () => {
    const [makara] = sankrantiTra(new Date('2026-01-10T00:00:00Z'), new Date('2026-01-20T00:00:00Z'));
    const [mina] = sankrantiTra(new Date('2026-03-10T00:00:00Z'), new Date('2026-03-20T00:00:00Z'));
    const rtu = rtuTra(new Date('2026-02-01T00:00:00Z'), new Date('2026-02-02T00:00:00Z'));
    expect(rtu).toHaveLength(1);
    expect(rtu[0]).toMatchObject({ id: 'sisira', nome: 'Śiśira', rasi: ['Makara', 'Kumbha'], convenzione: 'tradizionale' });
    expect(rtu[0].inizio).toEqual(makara.istante);
    expect(rtu[0].fine).toEqual(mina.istante);
  });

  it('un periodo a cavallo di un cambio mostra entrambe le ṛtu, in ordine', () => {
    const rtu = rtuTra(new Date('2025-11-01T00:00:00Z'), new Date('2025-12-01T00:00:00Z'));
    expect(rtu.map(r => r.id)).toEqual(['sarad', 'hemanta']);
    expect(rtu[0].fine).toEqual(rtu[1].inizio);
  });

  it('copre l’anno con le sei ṛtu nell’ordine classico', () => {
    const rtu = rtuTra(new Date('2025-01-20T00:00:00Z'), new Date('2026-01-10T00:00:00Z'));
    expect(rtu.map(r => r.id)).toEqual(['sisira', 'vasanta', 'grisma', 'varsa', 'sarad', 'hemanta']);
  });


});
