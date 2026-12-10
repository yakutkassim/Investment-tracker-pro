// Obfuscates the built JS bundle so the web code inside the APK is hard to read or copy.
import fs from 'node:fs';
import path from 'node:path';
import JavaScriptObfuscator from 'javascript-obfuscator';

const dir = path.resolve('dist/assets');
for (const f of fs.readdirSync(dir)) {
  if (!f.endsWith('.js')) continue;
  const p = path.join(dir, f);
  try {
    const out = JavaScriptObfuscator.obfuscate(fs.readFileSync(p, 'utf8'), {
      sourceType: 'module',
      compact: true,
      identifierNamesGenerator: 'hexadecimal',
      renameGlobals: false,
      stringArray: true,
      stringArrayThreshold: 0.8,
      stringArrayEncoding: ['base64'],
      rotateStringArray: true,
      controlFlowFlattening: false,
      deadCodeInjection: false,
      selfDefending: false,
      debugProtection: false,
      disableConsoleOutput: true,
      sourceMap: false,
    }).getObfuscatedCode();
    fs.writeFileSync(p, out);
    console.log('obfuscated', f);
  } catch (e) {
    console.warn('skipped (kept original):', f, e.message);
  }
}
