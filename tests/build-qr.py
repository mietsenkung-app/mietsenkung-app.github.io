"""Baut die zwei QR-Codes der Startseiten (assets/qr-*.svg) mit Kampagnenkennung.

Die QR-Codes sind der Weg vom Laptop aufs Handy. Sie tragen die Kennung
web_qr (Apple: ct, Google: utm_source), damit sie in den Store-Berichten
getrennt von den Knöpfen erscheinen. Kurz gehalten, weil der Code auf der
Seite nur 84 Pixel gross ist; Fehlerkorrektur L wie vorher.
Aufruf im Ordner website/:  python tests/build-qr.py
"""
import pathlib
import segno

ROOT = pathlib.Path(__file__).resolve().parent.parent
CAMPAIGN = 'web_qr'
TARGETS = {
    'qr-app-store.svg': f'https://apps.apple.com/app/id6765495437?ct={CAMPAIGN}&mt=8',
    'qr-google-play.svg': (
        'https://play.google.com/store/apps/details?id=com.mietsenkung.mietsenkung'
        f'&referrer=utm_source%3D{CAMPAIGN}'
    ),
}

for name, url in TARGETS.items():
    qr = segno.make(url, error='l')
    qr.save(str(ROOT / 'assets' / name), kind='svg', scale=10, dark='#0b1220',
            svgclass='segno', lineclass='qrline', xmldecl=False, omitsize=True)
    print(name, 'Version', qr.version, url)
