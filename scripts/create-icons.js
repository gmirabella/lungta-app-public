#!/usr/bin/env node
/**
 * Crea icone PNG placeholder per Expo.
 * Usa Canvas per generare immagini semplici.
 */

const fs = require('fs');
const path = require('path');

// Placeholder semplice: crea file vuoto per ora
// In produzione userai le icone generate da Codex

const assetsDir = path.join(__dirname, '..', 'assets');

// Crea file placeholder di 1x1 pixel
const placeholder = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

['icon.png', 'adaptive-icon.png', 'splash.png'].forEach(filename => {
  fs.writeFileSync(path.join(assetsDir, filename), placeholder);
  console.log(`Created ${filename}`);
});

console.log('✓ Placeholder icons created');
