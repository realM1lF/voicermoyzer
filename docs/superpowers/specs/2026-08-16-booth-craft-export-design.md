# Booth schärfen + fertiges Video holen

Datum: 2026-08-16  
Produkt: Voicermoyzer, lokales Dub-Studio im Browser.

## Ziel

Die bestehende Booth-Oberfläche bleibt. Tote Flächen verschwinden. Jeder Schritt zeigt, was passiert und was als Nächstes zu tun ist. Am Ende gibt es einen Knopf, der das fertige Video lädt (Bild + neue Stimme + Musik).

## Entscheidungen

- Weg: bestehendes Studio schärfen, kein Rebrand, kein Nachtpult, keine Editorial-Landing.
- Zuschnitt-Leiste: Filmbilder oben, Tonwelle unten, ein Paar Griffe für Start und Ende.
- Download: nur eine Datei, das fertige Video. Keine Extra-Stems.
- Schriften: Doto groß und an Text-Knöpfen, wenn lesbar. Instrument Serif für Fließtext. Zeiten bleiben Monospace.
- Kein Neon, keine Verläufe, keine leeren Balken.

## Was wir nicht bauen

- Marketing-Landing, dunkles Mischpult, Magazin-Look.
- Download von Einzelspuren.
- Neue Trenner-Modelle.
- Vue `Transition` mit `mode="out-in"`.

## Erscheinung

Bestehende Tokens bleiben die Basis:

- Grund `#e8eaee`
- Schrift `#12141a`, Nebentext `#5c616b`
- Monitor `#0c0d10`
- Rec `#de2030`
- Dock: helles Glas über dem Monitor, kein zweites helles Glas darauf stapeln

Doto (Google Fonts, Latin): Wortmarke „Voicermoyzer“, große Schritt-Namen, Text-Knöpfe (Weiter, Video holen, Neues Video, Weiterführen). Größe an Knöpfen mindestens 16px, weiter Laufweite prüfen. Wenn Doto unter 16px oder an 44px-Hits unleserlich ist: dieser Knopf fällt auf Instrument Serif zurück. Icon-Knöpfe (Play, vor, zurück) ohne Schrift.

Instrument Serif: Untertitel, Hinweise, Karten-Fließtext, Cue-Zeile, Fehlermeldungen.

Monospace (bestehend): alle Timecodes und Dauern.

Eine Akzentfarbe bleibt Rec-Rot. Sprecherfarben bleiben die vier vorhandenen.

## Bewegung

Zeigefinger und Inhalt bleiben zusammen. Ziehen aktualisiert die Leiste 1:1, inkl. Griff-Offset. Loslassen: Feder aus der aktuellen Position, Geschwindigkeit mitnehmen. Am Rand Gummi, kein harter Stopp. Druck-Feedback auf pointer-down, nicht erst auf click. `prefers-reduced-motion`: kurze Überblendung statt Feder.

Bestehende Helfer weiter nutzen: `spring.ts`, `rubberband.ts`, Pointer-Capture in `Filmstrip.vue`.

## Schritte

### Vorlage

Große Drop-Fläche im Monitor. Drei Trenner-Karten: Cocktail Fork, Bandit Plus, Bandit v2. Jede Karte sagt in einem Satz den Unterschied. Letzter Clip: Name plus Weiterführen.

### Zuschnitt

Unter dem Video:

1. Reihe Standbilder aus der Quelle (Filmstreifen).
2. Darunter die Tonwelle der Quelle.
3. Auswahl als durchgehendes Rechteck über beide Reihen.
4. Zwei Griffe, Start und Ende, über beide Reihen.
5. Rote Abspiel-Linie.

Zeiten oben an der Leiste: jetzt, Start–Ende, Länge der Auswahl. Play ist ein hit-großer Knopf. Weiter ist ein Text-Knopf (Doto, sonst Serif).

Leere graue Meter-Leiste ohne Welle und ohne Bilder gilt als Fehler.

### Tonspur

Gleicher Monitor. Text nennt das gewählte Modell und die laufende Zeit. Kein Fake-Fortschritt.

### Aufnahme

Bleibt Booth: Cue im Bild, Welle Original plus Take in Rec-Rot, Rec als einziger Kreis. Filmstreifen plus Welle der ganzen Länge, aktive Stelle markiert.

### Anhören

Gleiche Doppel-Leiste wie Zuschnitt, plus Sprecher-Blöcke. Hinweis: Originalstimme aus, Musik bleibt. Transport: Play, vor, zurück, zurück zur Booth.

Neuer Knopf **Video holen**.

## Video holen

Eine Datei: zugeschnittenes Bild, Beds durchgehend, Takes an ihren Stellen, Originalstimme aus (gleicher Mix wie Anhören).

Ablauf:

1. Nutzer drückt Video holen.
2. Knopf wird zu „Macht das Video.“ und ist gesperrt.
3. Server mischt Audio und packt es mit `ffmpeg` unter das zugeschnittene Video (H.264 + AAC, faststart).
4. Antwort ist die Datei zum Speichern, Name aus dem Projekt, z. B. `clip-sync.mp4`.
5. Fehler: Banner, Knopf wieder frei.

Technik: neuer Endpoint, z. B. `GET /api/projects/{id}/export`. Nur wenn Status `ready` und Stems da. Mix serverseitig analog zu `mixer.ts` mit `keepOriginal: false`. Datei unter `data/projects/{id}/`, nicht ins Git.

Kein Client-MediaRecorder als Hauptweg. Der Mix muss dem Anhören entsprechen.

## Dateien (Orientierung)

- `frontend/index.html`: Fonts laden (Doto, Instrument Serif).
- `frontend/src/style.css`: `--display`, `--serif`, Knopf- und Leisten-Styles.
- `frontend/src/components/Filmstrip.vue`: Frames + Welle, Griffe über beide Reihen.
- `frontend/src/lib/peaks.ts`: Welle für Zuschnitt und Anhören.
- `frontend/src/components/PlayStep.vue` + `Transport.vue`: Video holen.
- `backend/app/media.py` + `main.py`: Mix und Mux.
- Keine neuen Dependencies außer den zwei Google-Fonts.

## Fertig wenn

- Zuschnitt zeigt Bilder und Welle, Griffe wirken auf beides.
- Jeder Schritt hat sichtbare nächste Handlung.
- Anhören bietet Video holen. Die Datei spielt mit neuer Stimme und Musik, ohne Originaldialog unter den Takes.
- Doto sitzt auf Titel und lesbaren Text-Knöpfen. Zeiten bleiben Mono.
- `prefers-reduced-motion` und `prefers-reduced-transparency` bleiben beachtet.
