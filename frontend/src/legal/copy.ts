import type { LegalId, Locale } from '../i18n/locale'

export type LegalBlock = {
  heading?: string
  paragraphs?: string[]
  list?: string[]
  subsections?: LegalBlock[]
}

export type LegalPage = {
  id: LegalId
  title: string
  description: string
  h1: string
  intro?: string
  sections: LegalBlock[]
}

export const legalDe: Record<LegalId, LegalPage> = {
  licenses: {
    id: 'licenses',
    title: 'Lizenzen | Voicermoyzer',
    description: 'Lizenzen und Credits der Software, auf der Voicermoyzer aufbaut.',
    h1: 'Lizenzen und Credits',
    intro:
      'Voicermoyzer steht unter der MIT-Lizenz. Darunter liegt Open-Source-Software. Hier die wesentlichen Lizenzen und Hinweise. Keine vollständige Liste jedes transitiven Pakets.',
    sections: [
      {
        heading: 'Voicermoyzer',
        paragraphs: [
          'Voicermoyzer selbst: MIT-Lizenz. Volltext in LICENSE im Repository. https://opensource.org/licenses/MIT',
        ],
      },
      {
        heading: 'Oberfläche',
        paragraphs: ['Vue 3 und Vite, MIT-Lizenz. https://vuejs.org/ · https://vite.dev/'],
      },
      {
        heading: 'Studio-Server',
        paragraphs: [
          'FastAPI, MIT-Lizenz. https://fastapi.tiangolo.com/',
          'ffmpeg für Schnitt, Mix und Export. ffmpeg steht unter LGPL bzw. GPL, je nach Build. https://ffmpeg.org/',
        ],
      },
      {
        heading: 'Sprache und Trennung',
        list: [
          'faster-whisper, MIT. Transkription und Sprechstellen.',
          'Cocktail Fork (CFS), MIT, Copyright Mitsubishi Electric Research Laboratories (MERL), 2023.',
          'Demucs, MIT, Meta. Zusätzliche Stem-Arbeit.',
          'SpeechBrain, Apache-2.0. Sprechertrennung.',
          'Bandit Plus und Bandit v2. Gewichte und Code aus den jeweiligen Veröffentlichungen (u. a. Zenodo, Hugging Face, Music-Source-Separation-Training). Es gelten die Lizenzen der Ursprungsprojekte.',
          'PyTorch, BSD-style. https://pytorch.org/',
        ],
      },
      {
        heading: 'Schriften',
        paragraphs: [
          'Doto und Instrument Serif, SIL Open Font License. Die Dateien liegen lokal im Projekt, samt OFL-Text. Kein Abruf bei Google.',
        ],
      },
      {
        heading: 'MIT-Lizenz (Kurzfassung)',
        paragraphs: [
          'Hiermit wird unentgeltlich jeder Person, die eine Kopie der Software und der zugehörigen Dokumentationen erhält, die Erlaubnis erteilt, die Software uneingeschränkt zu nutzen, zu kopieren, zu verändern, zusammenzuführen und zu verbreiten, unter der Bedingung, dass der obige Copyright-Vermerk und dieser Genehmigungsvermerk in allen Kopien oder wesentlichen Teilen der Software enthalten sind. Die Software wird wie besehen ohne jegliche Gewährleistung bereitgestellt.',
          'Volltext: LICENSE im Repository · https://opensource.org/licenses/MIT',
        ],
      },
    ],
  },
}

export const legalEn: Record<LegalId, LegalPage> = {
  licenses: {
    id: 'licenses',
    title: 'Licenses | Voicermoyzer',
    description: 'Licenses and credits for the software Voicermoyzer is built on.',
    h1: 'Licenses and credits',
    intro:
      'Voicermoyzer is MIT-licensed. It stands on other open-source software. These are the main licenses and notices. Not a full list of every transitive package.',
    sections: [
      {
        heading: 'Voicermoyzer',
        paragraphs: [
          'Voicermoyzer itself: MIT License. Full text in LICENSE in the repository. https://opensource.org/licenses/MIT',
        ],
      },
      {
        heading: 'Interface',
        paragraphs: ['Vue 3 and Vite, MIT License. https://vuejs.org/ · https://vite.dev/'],
      },
      {
        heading: 'Studio server',
        paragraphs: [
          'FastAPI, MIT License. https://fastapi.tiangolo.com/',
          'ffmpeg for trim, mix and export. ffmpeg is LGPL or GPL, depending on the build. https://ffmpeg.org/',
        ],
      },
      {
        heading: 'Speech and separation',
        list: [
          'faster-whisper, MIT. Transcription and spoken lines.',
          'Cocktail Fork (CFS), MIT, Copyright Mitsubishi Electric Research Laboratories (MERL), 2023.',
          'Demucs, MIT, Meta. Extra stem work.',
          'SpeechBrain, Apache-2.0. Speaker split.',
          'Bandit Plus and Bandit v2. Weights and code from the respective releases (including Zenodo, Hugging Face, Music-Source-Separation-Training). The licenses of those projects apply.',
          'PyTorch, BSD-style. https://pytorch.org/',
        ],
      },
      {
        heading: 'Typefaces',
        paragraphs: [
          'Doto and Instrument Serif, SIL Open Font License. The files live locally in the project, including the OFL text. No request to Google.',
        ],
      },
      {
        heading: 'MIT License (summary)',
        paragraphs: [
          'Permission is hereby granted, free of charge, to any person obtaining a copy of the software and associated documentation files to deal in the software without restriction, including the rights to use, copy, modify, merge and distribute copies, subject to the condition that the above copyright notice and this permission notice be included in all copies or substantial portions of the software. The software is provided as is, without warranty of any kind.',
          'Full text: LICENSE in the repository · https://opensource.org/licenses/MIT',
        ],
      },
    ],
  },
}

export const legalPages: Record<Locale, Record<LegalId, LegalPage>> = {
  de: legalDe,
  en: legalEn,
}
