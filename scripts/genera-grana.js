// Genera due tasselli PNG di rumore (per tema chiaro e scuro) da ripetere come grana.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const LATO = 160;

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function blocco(tipo, dati) {
  const len = Buffer.alloc(4); len.writeUInt32BE(dati.length);
  const td = Buffer.concat([Buffer.from(tipo), dati]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function tassello(tono, alfaMax, seme) {
  let s = seme;
  const caso = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 0xffffffff);
  const righe = [];
  for (let y = 0; y < LATO; y++) {
    const riga = Buffer.alloc(1 + LATO * 4);
    for (let x = 0; x < LATO; x++) {
      const o = 1 + x * 4;
      riga[o] = riga[o + 1] = riga[o + 2] = tono;
      riga[o + 3] = Math.round(caso() ** 2 * alfaMax);
    }
    righe.push(riga);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(LATO, 0); ihdr.writeUInt32BE(LATO, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    blocco('IHDR', ihdr),
    blocco('IDAT', zlib.deflateSync(Buffer.concat(righe), { level: 9 })),
    blocco('IEND', Buffer.alloc(0))
  ]);
}

const dir = path.join(__dirname, '..', 'src', 'ui');
fs.writeFileSync(path.join(dir, 'grana-chiara.png'), tassello(40, 34, 7));
fs.writeFileSync(path.join(dir, 'grana-scura.png'), tassello(235, 24, 11));
