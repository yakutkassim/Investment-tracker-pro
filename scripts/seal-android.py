"""Run after `npx cap sync android` and before gradle.

Embeds (XOR-encoded) into SecurityConfig.java:
  - the SHA-256 fingerprint of the release signing certificate  (env EXPECTED_CERT_SHA256)
  - a SHA-256 digest of every packaged web file (assets/public)  -> detects modified JS/HTML
"""
import glob, hashlib, os, pathlib, re, sys

cert = os.environ.get('EXPECTED_CERT_SHA256', '').replace(':', '').strip().upper()
if len(cert) != 64:
    print('ERROR: EXPECTED_CERT_SHA256 missing or invalid'); sys.exit(1)

pub = pathlib.Path('android/app/src/main/assets/public')
if not pub.is_dir():
    print('ERROR: web assets not found (run cap sync first)'); sys.exit(1)

def assets_digest(root: pathlib.Path) -> str:
    rels = []
    for f in root.rglob('*'):
        if f.is_file():
            rel = f.relative_to(root).as_posix()
            if any(part.startswith('.') or part.endswith('~') for part in rel.split('/')):
                continue  # aapt ignores these
            rels.append(rel)
    h = hashlib.sha256()
    for rel in sorted(rels):
        h.update(rel.encode('utf-8')); h.update(b'\0')
        h.update((root / rel).read_bytes()); h.update(b'\0')
    return h.hexdigest().upper()

def enc(s: str) -> str:
    return ', '.join(str(ord(c) ^ 0x5A) for c in s)

files = glob.glob('android/app/src/main/java/**/SecurityConfig.java', recursive=True)
if not files:
    print('ERROR: SecurityConfig.java not found'); sys.exit(1)
p = pathlib.Path(files[0]); s = p.read_text()
digest = assets_digest(pub)
s = re.sub(r'(int\[\] CERT = \{)[^}]*(\};)', lambda m: f'{m.group(1)} {enc(cert)} {m.group(2)}', s, count=1)
s = re.sub(r'(int\[\] ASSETS = \{)[^}]*(\};)', lambda m: f'{m.group(1)} {enc(digest)} {m.group(2)}', s, count=1)
p.write_text(s)
print('sealed: cert', cert[:12] + '…', '| web files digest', digest[:12] + '…')
