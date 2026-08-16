# Voicermoyzer

Privates Dub-Studio im Browser. Du lädst ein Video, wählst den Abschnitt, sprichst jede Sprechstelle ein, hörst den Clip mit deiner Stimme.

Kein YouTube-Download. Nur Dateien, die schon auf deinem Rechner liegen.

## Ablauf

1. Video hochladen
2. Start und Ende setzen
3. Programm findet Sprechstellen
4. Stelle für Stelle aufnehmen
5. Clip anhören: Bild original, Stimme deine

## Start

Voraussetzung: `ffmpeg`, `ffprobe`, Node, Python 3.

```bash
python3 -m venv backend/.venv
backend/.venv/bin/pip install -r backend/requirements.txt
cd frontend && npm install && cd ..
chmod +x dev.sh
./dev.sh
```

Dann [http://127.0.0.1:5180](http://127.0.0.1:5180)

Erstes Analysieren lädt das Whisper-Modell (einmal, ein paar hundert MB). Ohne GPU dauert ein kurzer Clip Minuten. Fehlt Whisper, sucht ffmpeg nur Stille. Dann gibt es keine Textzeile, die Stellen bleiben.

## Daten

Projekte liegen in `data/projects/`. Bleiben lokal.

## Lizenz

MIT. Siehe [LICENSE](LICENSE).
