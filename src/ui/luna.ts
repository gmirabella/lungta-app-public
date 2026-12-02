// Percorso SVG della parte illuminata della luna, vista dall'emisfero nord.
export function percorsoLuna(elongazione: number, cx: number, cy: number, r: number): string {
  const e = ((elongazione % 360) + 360) % 360;
  const crescente = e < 180;
  const rx = Math.abs(Math.cos((e * Math.PI) / 180)) * r;
  const gibbosa = e > 90 && e < 270;
  const alto = `${cx} ${cy - r}`;
  const basso = `${cx} ${cy + r}`;
  const bordo = crescente ? 1 : 0;
  const terminatore = gibbosa === crescente ? 1 : 0;
  return `M ${alto} A ${r} ${r} 0 0 ${bordo} ${basso} A ${rx} ${r} 0 0 ${terminatore} ${alto} Z`;
}
