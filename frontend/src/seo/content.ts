import type { Locale } from '../i18n/locale'

export type { Locale }

export type Faq = { q: string; a: string }

export type SeoSection = {
  h2: string
  body: string[]
  h3?: Array<{ heading: string; body: string[] }>
}

export type SeoPage = {
  locale: Locale
  htmlLang: 'de' | 'en'
  path: '/' | '/en/'
  title: string
  description: string
  ogTitle: string
  ogDescription: string
  h1: string
  lede: string
  sections: SeoSection[]
  faqs: Faq[]
}

/**
 * On-page copy for the article under the booth.
 * Strings may contain <a href> for `/`, `/en/`, `#studio`, `#faq` only.
 * Canonical / hreflang / og:url: `absoluteUrl(page.path)` in `./site.ts`
 * (placeholder origin `https://example.com` until VITE_SITE_URL is set).
 * Render one h1 from `h1`. Wordmark is not a heading.
 * FAQ: `sections` h2 + `faqs` as h3. Answers must stay identical in schema.
 */
export const seoDe: SeoPage = {
  locale: 'de',
  htmlLang: 'de',
  path: '/',
  title: 'Video synchronisieren mit eigener Stimme | Voicermoyzer',
  description:
    'Video synchronisieren im Browser: Clip vom Rechner, Dialog selbst einsprechen, Bild und Musik behalten. Lokal, ohne YouTube-Download, ohne Sprecher zu buchen.',
  ogTitle: 'Video synchronisieren mit eigener Stimme',
  ogDescription:
    'Clip vom Rechner laden, Stellen selbst sprechen. Bild bleibt. Musik bleibt. Fertiges Video holen.',
  h1: 'Video synchronisieren mit deiner Stimme',
  lede:
    'Du nimmst einen Clip, der schon auf dem Rechner liegt, und sprichst den Dialog selbst. Bild bleibt das Original, Musik und Geräusche auch. <a href="#studio">Hier oben lädst du das Video</a>. <a href="#faq">Fragen</a> stehen weiter unten.',
  sections: [
    {
      h2: 'Was Video synchronisieren hier heißt',
      body: [
        'Viele suchen unter Video synchronisieren eine Agentur oder einen Sprecher. Voicermoyzer ist das Gegenteil: du machst die Stimme. Die Datei kommt von deiner Festplatte, nicht von einer URL.',
        'Wenn du eine Stelle eingesprochen hast, versucht das Studio, die alte Stimme darunter wegzunehmen. Musik und Geräusche sollen liegen bleiben. Klingt der Clip danach noch nach dem Original, nur mit dir drauf, hat es geklappt.',
        'Das lohnt sich für einen Abschnitt, den du an einem Nachmittag schaffst. Einen ganzen Film in einem Rutsch würde ich hier nicht versuchen.',
        'Englisch: <a href="/en/">dub a video</a>.',
      ],
    },
    {
      h2: 'Vom Upload bis zum fertigen Clip',
      body: [
        'Auf dieser Seite wählst du das Video. Danach geht es in die Bearbeitung: Zuschnitt, Tonspur, Aufnahme, Anhören. Einen angefangenen Clip kannst du später weiterführen.',
      ],
      h3: [
        {
          heading: 'Datei und Zuschnitt',
          body: [
            'mp4, webm, mkv oder mov. Die Datei bleibt bei dir, das Studio läuft lokal. Nach dem Upload setzt du Start und Ende. Schneide auf den Teil, den du wirklich einsprichst. Den Rest brauchst du in der Aufnahme nicht.',
          ],
        },
        {
          heading: 'Was die Analyse macht',
          body: [
            'Whisper sucht Sprechstellen und schreibt den Text, wenn das Modell da ist. Ein Trenner löst Stimme von Musik. Zusätzlich versucht das Studio, Sprecher auseinanderzuhalten, auch wenn sie sich überlagern.',
            'Cocktail Fork ist der schnelle, ältere Trenner. Bandit Plus trifft genauer, lädt beim ersten Mal aber das Modell. Bandit v2 kann mehr Sprachen und ist beim ersten Lauf am schwersten.',
            'Beim ersten Analysieren kommen die Modelle. Das dauert. Ohne Grafikkarte eher Minuten als Sekunden. Fehlt Whisper, sucht ffmpeg nur Stille. Die Stellen sind dann da, der Text nicht.',
          ],
        },
        {
          heading: 'Einsprechen und Video holen',
          body: [
            'Du hörst die Stelle, dann sprichst du sie. Deine Aufnahme liegt auf der Musik. Beim Anhören siehst du weiter das Originalbild, die alte Stimme ist aus. Wenn es sitzt, holst du das fertige Video.',
          ],
        },
      ],
    },
    {
      h2: 'Wofür das nicht gedacht ist',
      body: [
        'Voicermoyzer lädt nichts von YouTube. Es bucht auch niemanden und legt kein Konto an. Projekte liegen auf der Maschine, die das Studio startet, im Ordner data/projects/.',
        'Wer 90 Minuten Film am Stück einsprechen will, ist hier falsch. Das Tool ist für Clips.',
      ],
    },
    {
      h2: 'Warum manchmal noch die alte Stimme zu hören ist',
      body: [
        'Cocktail Fork, Bandit Plus und Bandit v2 sehen nur den fertigen Stereo-Mix. Stimme und Musik sitzen oft in denselben Frequenzen. Dann bleibt ein Rest der alten Stimme, oder es entsteht ein Loch, wo beides war.',
        'Das ist keine versteckte Schwäche, die wir schönreden. So weit kommt Source-Separation von einem Print. Hollywood-ADR ist das nicht.',
      ],
    },
    {
      h2: 'Häufige Fragen',
      body: ['Wenn du unsicher bist, ob das Tool zu deinem Clip passt, stehen die Antworten hier.'],
    },
  ],
  faqs: [
    {
      q: 'Was bedeutet Video synchronisieren bei Voicermoyzer?',
      a: 'Du sprichst den Dialog selbst. Das Bild bleibt das Original. Musik und Geräusche bleiben. Unter deinen Aufnahmen versucht das Studio, die alte Stimme wegzunehmen.',
    },
    {
      q: 'Kann ich ein YouTube-Video synchronisieren ohne Datei?',
      a: 'Nein. Nur Dateien, die schon auf deinem Rechner liegen. Voicermoyzer lädt nichts von YouTube.',
    },
    {
      q: 'Bleibt die Musik im Clip?',
      a: 'Ja. Musik und Geräusche sollen liegen bleiben. Der Mix legt deine Aufnahmen darauf und nimmt die Originalstimme raus, soweit der Trenner das schafft.',
    },
    {
      q: 'Wo speichert Voicermoyzer meine Projekte?',
      a: 'Auf der Maschine, die das Studio startet, im Ordner data/projects/. Es gibt kein Konto und keinen Upload in eine Cloud.',
    },
    {
      q: 'Warum höre ich noch Reste der alten Stimme?',
      a: 'Die Trenner sehen nur den fertigen Stereo-Mix. Restsprache oder ein Loch können bleiben. Das ist eine Grenze der Trennung, kein versteckter Fehler.',
    },
    {
      q: 'Kann ich damit einen ganzen Film synchronisieren?',
      a: 'Eher nicht. Du setzt Start und Ende. Das Tool ist für Clips, nicht für 90 Minuten in einem Rutsch.',
    },
  ],
}

export const seoEn: SeoPage = {
  locale: 'en',
  htmlLang: 'en',
  path: '/en/',
  title: 'Dub a video yourself in the browser | Voicermoyzer',
  description:
    'Dub a video in the browser: load a clip from your machine, speak the lines, keep the picture and the music. Local. No YouTube download, no hired talent.',
  ogTitle: 'Dub a video with your own voice',
  ogDescription:
    'Load a clip from your machine and speak the lines. Picture stays. Music stays. Then get the finished video.',
  h1: 'Dub a video with your own voice',
  lede:
    'Take a clip that already sits on your machine and speak the dialogue yourself. The picture stays the original. So do the music and the effects. <a href="#studio">Upload starts here</a>. <a href="#faq">Questions</a> are further down.',
  sections: [
    {
      h2: 'What it means to dub a video here',
      body: [
        'A lot of people searching for how to dub a video want a studio or a voice actor. Voicermoyzer is the other way around: you are the voice. The file comes from your disk, not from a URL.',
        'After you record a line, the studio tries to pull the old dialogue out from under it. Music and effects should stay. If the clip still sounds like itself, just with you on it, it worked.',
        'This is worth it for a stretch you can finish in an afternoon. I would not try a whole feature in one pass.',
        'German: <a href="/">Video synchronisieren</a>.',
      ],
    },
    {
      h2: 'From upload to the finished clip',
      body: [
        'On this page you pick the video. Editing comes after that: trim, stems, record, play. You can come back to a clip you already started.',
      ],
      h3: [
        {
          heading: 'File and trim',
          body: [
            'mp4, webm, mkv or mov. The file stays with you. The studio runs locally. After upload you set start and end. Trim to the part you will actually speak. You do not need the rest in the session.',
          ],
        },
        {
          heading: 'What analysis does',
          body: [
            'Whisper finds spoken lines and writes the text when the model is there. A splitter lifts voice off the music. The studio also tries to tell speakers apart, even when they overlap.',
            'Cocktail Fork is the fast, older splitter. Bandit Plus is more precise, but the first run downloads the model. Bandit v2 covers more languages and is the heaviest first run.',
            'The first analysis pulls the models down. That takes time. Without a GPU, think minutes, not seconds. If Whisper is missing, ffmpeg only hunts silence. You still get the lines. You do not get the text.',
          ],
        },
        {
          heading: 'Record and get the video',
          body: [
            'Hear the line, then speak it. Your take sits on the music. On playback you still see the original picture and the old voice is out. When it sits right, you get the finished video.',
          ],
        },
      ],
    },
    {
      h2: 'What this is not for',
      body: [
        'Voicermoyzer does not fetch YouTube. It does not hire anyone and it does not open an account. Projects live on the machine that starts the studio, in the data/projects/ folder.',
        'If you want to dub ninety minutes in one sitting, this is the wrong tool. It is built for clips.',
      ],
    },
    {
      h2: 'Why you might still hear the old voice',
      body: [
        'Cocktail Fork, Bandit Plus and Bandit v2 only see the finished stereo mix. Voice and music often share the same frequencies. Then a bit of the old voice stays, or you get a hole where both sat.',
        'That is not a bug we dress up. That is how far source-separation gets from a print. It is not Hollywood ADR.',
      ],
    },
    {
      h2: 'Common questions',
      body: ['If you are not sure the tool fits your clip, the answers are here.'],
    },
  ],
  faqs: [
    {
      q: 'What does it mean to dub a video in Voicermoyzer?',
      a: 'You speak the dialogue yourself. The picture stays the original. Music and effects stay. Under your recordings the studio tries to pull the old voice out.',
    },
    {
      q: 'Can I dub a YouTube video without a file?',
      a: 'No. Only files that already sit on your machine. Voicermoyzer does not fetch YouTube.',
    },
    {
      q: 'Does the music stay in the clip?',
      a: 'Yes. Music and effects should stay. The mix lays your recordings on top and takes the original voice out, as far as the splitter can.',
    },
    {
      q: 'Where does Voicermoyzer store my projects?',
      a: 'On the machine that starts the studio, in the data/projects/ folder. There is no account and no upload to a cloud.',
    },
    {
      q: 'Why do I still hear leftover speech?',
      a: 'The splitters only see the finished stereo mix. Leftover speech or a hole can remain. That is a limit of the split, not a hidden bug.',
    },
    {
      q: 'Can I dub a whole feature film?',
      a: 'Probably not. You set start and end. The tool is for clips, not ninety minutes in one pass.',
    },
  ],
}

export const seoPages: Record<Locale, SeoPage> = {
  de: seoDe,
  en: seoEn,
}
