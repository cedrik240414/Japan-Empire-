// Schützt den Spielcode für die Website: unlesbar machen + Selbstschutz (veränderter Code läuft nicht mehr) + DevTools-Bremse.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import JavaScriptObfuscator from 'javascript-obfuscator';
const R = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = fs.readFileSync(path.join(R, 'game.js'), 'utf8').replace(/window\.__JE = \{[^\n]*\n/, '');
const out = JavaScriptObfuscator.obfuscate(src, {
  compact: true, simplify: true, target: 'browser', seed: 7,
  identifierNamesGenerator: 'mangled', renameGlobals: false,
  stringArray: true, stringArrayEncoding: ['base64'], stringArrayThreshold: .6, stringArrayRotate: true, stringArrayShuffle: true,
  splitStrings: false, controlFlowFlattening: false, deadCodeInjection: false, numbersToExpressions: false,
  selfDefending: true, debugProtection: true, disableConsoleOutput: false, transformObjectKeys: false, unicodeEscapeSequence: false
}).getObfuscatedCode();
fs.writeFileSync(path.join(R, 'server', 'game.protected.js'), out);
console.log('geschützt:', (src.length / 1024).toFixed(0) + ' KB →', (out.length / 1024).toFixed(0) + ' KB');
