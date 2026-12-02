import { useState } from 'react';
import { Impostazioni } from '@/schermate/Impostazioni';

export default function ImpostazioniRoute() {
  const [oggi] = useState(() => new Date());
  return <Impostazioni oggi={oggi} />;
}
