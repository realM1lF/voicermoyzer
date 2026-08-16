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
  impressum: {
    id: 'impressum',
    title: 'Impressum | Voicermoyzer',
    description: 'Impressum von Voicermoyzer. Angaben gemäß § 5 DDG.',
    h1: 'Impressum',
    sections: [
      {
        heading: 'Angaben gemäß § 5 DDG',
        subsections: [
          {
            heading: 'Verantwortlich für den Inhalt',
            paragraphs: ['Sebastian Schwerdhöfer', 'Hauptstraße 51', '97204 Höchberg', 'Deutschland'],
          },
          {
            heading: 'Kontakt',
            paragraphs: ['E-Mail: sapple.schwerdhoefer@gmail.com'],
          },
        ],
      },
      {
        heading: 'Haftung für Inhalte',
        paragraphs: [
          'Als Diensteanbieter sind wir gemäß § 7 Abs. 1 DDG für eigene Inhalte auf diesen Seiten nach den allgemeinen Gesetzen verantwortlich. Nach §§ 8 bis 10 DDG sind wir als Diensteanbieter jedoch nicht verpflichtet, übermittelte oder gespeicherte fremde Informationen zu überwachen oder nach Umständen zu forschen, die auf eine rechtswidrige Tätigkeit hinweisen.',
          'Verpflichtungen zur Entfernung oder Sperrung der Nutzung von Informationen nach den allgemeinen Gesetzen bleiben hiervon unberührt. Eine diesbezügliche Haftung ist jedoch erst ab dem Zeitpunkt der Kenntnis einer konkreten Rechtsverletzung möglich. Bei Bekanntwerden von entsprechenden Rechtsverletzungen werden wir diese Inhalte umgehend entfernen.',
        ],
      },
      {
        heading: 'Haftung für Links',
        paragraphs: [
          'Unser Angebot kann Links zu externen Websites Dritter enthalten, auf deren Inhalte wir keinen Einfluss haben. Deshalb können wir für diese fremden Inhalte auch keine Gewähr übernehmen. Für die Inhalte der verlinkten Seiten ist stets der jeweilige Anbieter oder Betreiber der Seiten verantwortlich.',
        ],
      },
      {
        heading: 'Urheberrecht',
        paragraphs: [
          'Die durch die Seitenbetreiber erstellten Inhalte und Werke auf diesen Seiten unterliegen dem deutschen Urheberrecht. Die Vervielfältigung, Bearbeitung, Verbreitung und jede Art der Verwertung außerhalb der Grenzen des Urheberrechtes bedürfen der schriftlichen Zustimmung des jeweiligen Autors bzw. Erstellers.',
        ],
      },
      {
        heading: 'Zum Angebot',
        paragraphs: [
          'Voicermoyzer ist ein lokales Studio im Browser. Du lädst einen Clip von deinem Rechner, sprichst Dialog neu ein und holst das fertige Video. Es ist kein Marktplatz für Sprecher und kein YouTube-Downloader.',
        ],
      },
    ],
  },
  privacy: {
    id: 'privacy',
    title: 'Datenschutzerklärung | Voicermoyzer',
    description: 'Datenschutz bei Voicermoyzer. Lokal, ohne Konto, ohne Tracker.',
    h1: 'Datenschutzerklärung',
    sections: [
      {
        heading: '1. Datenschutz auf einen Blick',
        subsections: [
          {
            heading: 'Allgemeine Hinweise',
            paragraphs: [
              'Die folgenden Hinweise geben einen einfachen Überblick darüber, was mit Ihren personenbezogenen Daten passiert, wenn Sie diese Website besuchen oder das lokale Studio nutzen. Personenbezogene Daten sind alle Daten, mit denen Sie persönlich identifiziert werden können.',
            ],
          },
          {
            heading: 'Verantwortlicher',
            paragraphs: [
              'Die Datenverarbeitung erfolgt durch den Betreiber:',
              'Sebastian Schwerdhöfer',
              'Hauptstraße 51',
              '97204 Höchberg',
              'Deutschland',
              'E-Mail: sapple.schwerdhoefer@gmail.com',
            ],
          },
          {
            heading: 'Keine Analyse, kein Konto',
            paragraphs: [
              'Voicermoyzer setzt keine Tracking-Cookies. Es gibt kein Google Analytics, kein Plausible, kein Werbe-Tracking und kein Benutzerkonto.',
            ],
          },
        ],
      },
      {
        heading: '2. Öffentliche Website und Hosting',
        paragraphs: [
          'Wenn Sie die öffentliche Website aufrufen, verarbeitet der jeweilige Hosting-Anbieter technisch notwendige Server-Logdaten. Dazu können gehören: IP-Adresse, Browsertyp und Browserversion, Betriebssystem, Referrer-URL, Hostname, Uhrzeit der Anfrage. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an einer sicheren, erreichbaren Bereitstellung der Website).',
          'Eine Zusammenführung dieser Daten mit anderen Datenquellen erfolgt nicht. Die Speicherdauer richtet sich nach den üblichen Fristen des Hosters, in der Regel wenige Tage bis Wochen, soweit keine längere Aufbewahrung zur Störungsbeseitigung nötig ist.',
        ],
      },
      {
        heading: '3. Schriften',
        paragraphs: [
          'Doto und Instrument Serif liegen im Projekt und werden von unserem eigenen Angebot ausgeliefert. Es erfolgt kein Abruf bei Google Fonts. Ihr Browser stellt dafür keine Verbindung zu fonts.googleapis.com oder fonts.gstatic.com her.',
        ],
      },
      {
        heading: '4. Lokales Studio',
        subsections: [
          {
            heading: 'Videos, Takes, Projekte',
            paragraphs: [
              'Voicermoyzer ist als lokales Studio gebaut. Wenn Sie ein Video wählen, Zuschnitt, Analyse und Aufnahme laufen auf der Maschine, die das Studio startet. Dateien liegen in data/projects/ auf dieser Maschine. Der Betreiber der öffentlichen Website erhält diese Dateien nicht, solange Sie das Studio bei sich lokal betreiben.',
              'Rechtsgrundlage für die lokale Verarbeitung ist Art. 6 Abs. 1 lit. b DSGVO (Erfüllung der von Ihnen angeforderten Studio-Funktion).',
            ],
          },
          {
            heading: 'Mikrofon',
            paragraphs: [
              'Für die Aufnahme fragt der Browser die Mikrofonberechtigung an. Die Aufnahme bleibt im Projektordner auf der lokalen Maschine. Ohne Mikrofon können Sie keine Takes legen.',
            ],
          },
          {
            heading: 'Lokale Speicherung im Browser',
            paragraphs: [
              'Im LocalStorage merkt sich der Browser die ID und den Namen des letzten Projekts, damit Sie einen Clip weiterführen können. Diese Daten gehen nicht automatisch an einen Server des Betreibers. Sie können sie in den Browser-Einstellungen unter Website-Daten löschen entfernen.',
            ],
          },
        ],
      },
      {
        heading: '5. Allgemeine Hinweise',
        paragraphs: [
          'Die Betreiber dieser Seiten nehmen den Schutz Ihrer persönlichen Daten ernst. Wir behandeln personenbezogene Daten vertraulich und entsprechend den gesetzlichen Datenschutzvorschriften sowie dieser Datenschutzerklärung.',
          'Die Nutzung der Website ist ohne Angabe personenbezogener Daten möglich. Soweit personenbezogene Daten erhoben werden, erfolgt das, soweit möglich, auf freiwilliger Basis.',
        ],
      },
      {
        heading: '6. Externe Links',
        paragraphs: [
          'Die Seiten können Links zu externen Websites enthalten. Beim Klick verlassen Sie unser Angebot. Für die Datenschutzpraktiken dieser Seiten sind deren Betreiber verantwortlich.',
        ],
      },
      {
        heading: '7. Ihre Rechte',
        paragraphs: [
          'Sie haben gegenüber dem Verantwortlichen folgende Rechte nach der DSGVO: Auskunft (Art. 15), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung der Verarbeitung (Art. 18), Datenübertragbarkeit (Art. 20) und Widerspruch gegen Verarbeitungen auf Grundlage von Art. 6 Abs. 1 lit. f DSGVO (Art. 21).',
          'Sie haben außerdem das Recht, sich bei einer Datenschutz-Aufsichtsbehörde zu beschweren (Art. 77 DSGVO). Zuständig ist in der Regel der Bayerische Landesbeauftragte für den Datenschutz, Wagmüllerstraße 18, 80538 München, https://www.datenschutz-bayern.de/',
          'Hierzu sowie zu weiteren Fragen zum Thema Datenschutz können Sie sich jederzeit unter der im Impressum angegebenen Adresse an uns wenden.',
        ],
      },
      {
        heading: '8. Speicherdauer und Löschung',
        paragraphs: [
          'Projektordner in data/projects/ bleiben auf der lokalen Maschine, bis Sie sie dort löschen.',
          'Der Eintrag zum letzten Clip im LocalStorage bleibt, bis Sie ihn im Browser löschen.',
          'Server-Logdateien beim Hoster der öffentlichen Website werden nach dessen üblichen Fristen gelöscht.',
        ],
      },
      {
        heading: '9. Cookies und lokale Speicherung (TDDDG)',
        paragraphs: [
          'Diese Website setzt keine Tracking-Cookies. LocalStorage speichert nur den letzten Clip (ID und Name), damit Weiterführen funktioniert. Das ist nach § 25 Abs. 2 TDDDG technisch erforderlich. Ein Cookie-Banner ist dafür nicht nötig.',
        ],
      },
    ],
  },
  licenses: {
    id: 'licenses',
    title: 'Lizenzen | Voicermoyzer',
    description: 'Lizenzen und Credits der Software, auf der Voicermoyzer aufbaut.',
    h1: 'Lizenzen und Credits',
    intro:
      'Voicermoyzer steht auf Open-Source-Software. Hier die wesentlichen Lizenzen und Hinweise. Keine vollständige Liste jedes transitiven Pakets.',
    sections: [
      {
        heading: 'Oberfläche',
        paragraphs: [
          'Vue 3 und Vite, MIT-Lizenz. https://vuejs.org/ · https://vite.dev/',
        ],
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
          'Volltext: https://opensource.org/licenses/MIT',
        ],
      },
    ],
  },
}

export const legalEn: Record<LegalId, LegalPage> = {
  impressum: {
    id: 'impressum',
    title: 'Imprint | Voicermoyzer',
    description: 'Imprint for Voicermoyzer. Information pursuant to § 5 DDG.',
    h1: 'Imprint',
    sections: [
      {
        heading: 'Information pursuant to § 5 DDG',
        subsections: [
          {
            heading: 'Responsible for content',
            paragraphs: ['Sebastian Schwerdhöfer', 'Hauptstraße 51', '97204 Höchberg', 'Germany'],
          },
          {
            heading: 'Contact',
            paragraphs: ['Email: sapple.schwerdhoefer@gmail.com'],
          },
        ],
      },
      {
        heading: 'Liability for content',
        paragraphs: [
          'As a service provider, we are responsible for our own content on these pages in accordance with § 7 (1) DDG under general law. According to §§ 8 to 10 DDG, however, we are not obliged as a service provider to monitor transmitted or stored third-party information or to investigate circumstances that indicate illegal activity.',
          'Obligations to remove or block the use of information under general law remain unaffected. Liability in this regard is only possible from the time we become aware of a specific legal violation. If we become aware of corresponding legal violations, we will remove this content immediately.',
        ],
      },
      {
        heading: 'Liability for links',
        paragraphs: [
          'Our offer may contain links to external third-party websites over whose content we have no influence. Therefore we cannot assume any liability for this external content. The respective provider or operator of the linked pages is always responsible for their content.',
        ],
      },
      {
        heading: 'Copyright',
        paragraphs: [
          'The content and works created by the site operators on these pages are subject to German copyright law. Reproduction, editing, distribution and any kind of use outside the limits of copyright require the written consent of the respective author or creator.',
        ],
      },
      {
        heading: 'About the service',
        paragraphs: [
          'Voicermoyzer is a local booth in the browser. You load a clip from your machine, speak the dialogue again, and get the finished video. It is not a marketplace to hire talent and not a YouTube downloader.',
        ],
      },
    ],
  },
  privacy: {
    id: 'privacy',
    title: 'Privacy Policy | Voicermoyzer',
    description: 'Privacy at Voicermoyzer. Local, no account, no trackers.',
    h1: 'Privacy Policy',
    sections: [
      {
        heading: '1. Privacy at a glance',
        subsections: [
          {
            heading: 'General information',
            paragraphs: [
              'These notes give a simple overview of what happens to your personal data when you visit this website or use the local studio. Personal data is any data with which you can be personally identified.',
            ],
          },
          {
            heading: 'Controller',
            paragraphs: [
              'Data processing is carried out by the operator:',
              'Sebastian Schwerdhöfer',
              'Hauptstraße 51',
              '97204 Höchberg',
              'Germany',
              'Email: sapple.schwerdhoefer@gmail.com',
            ],
          },
          {
            heading: 'No analytics, no account',
            paragraphs: [
              'Voicermoyzer does not set tracking cookies. There is no Google Analytics, no Plausible, no ad tracking, and no user account.',
            ],
          },
        ],
      },
      {
        heading: '2. Public website and hosting',
        paragraphs: [
          'When you open the public website, the hosting provider processes technically necessary server logs. These may include IP address, browser type and version, operating system, referrer URL, host name, and time of the request. Legal basis: Art. 6(1)(f) GDPR (legitimate interest in securely hosting and delivering the website).',
          'This data is not merged with other sources. Retention follows the usual periods of the host, typically a few days to weeks, unless longer retention is needed to fix incidents.',
        ],
      },
      {
        heading: '3. Typefaces',
        paragraphs: [
          'Doto and Instrument Serif ship with the project and are served from our own origin. The browser does not request Google Fonts. No connection is made to fonts.googleapis.com or fonts.gstatic.com.',
        ],
      },
      {
        heading: '4. Local studio',
        subsections: [
          {
            heading: 'Videos, takes, projects',
            paragraphs: [
              'Voicermoyzer is built as a local studio. When you choose a video, trim, analysis and recording run on the machine that starts the studio. Files live in data/projects/ on that machine. The operator of the public website does not receive those files while you run the studio locally.',
              'Legal basis for the local processing: Art. 6(1)(b) GDPR (providing the studio feature you request).',
            ],
          },
          {
            heading: 'Microphone',
            paragraphs: [
              'Recording asks the browser for microphone permission. The take stays in the project folder on the local machine. Without a microphone you cannot record takes.',
            ],
          },
          {
            heading: 'Local storage in your browser',
            paragraphs: [
              'LocalStorage keeps the id and name of the last project so you can continue a clip. This is not sent automatically to the operator’s server. You can delete it in your browser settings under clear site data.',
            ],
          },
        ],
      },
      {
        heading: '5. General notes',
        paragraphs: [
          'The operators of these pages take the protection of your personal data seriously. We treat personal data confidentially and in accordance with statutory data protection rules and this privacy policy.',
          'Use of the website is possible without providing personal data. Where personal data is collected, this is done on a voluntary basis wherever possible.',
        ],
      },
      {
        heading: '6. External links',
        paragraphs: [
          'The pages may contain links to external websites. When you click such a link, you leave our service. The operators of those sites are responsible for their privacy practices.',
        ],
      },
      {
        heading: '7. Your rights',
        paragraphs: [
          'You have the following rights under the GDPR vis-à-vis the controller: access (Art. 15), rectification (Art. 16), erasure (Art. 17), restriction of processing (Art. 18), data portability (Art. 20), and objection to processing based on Art. 6(1)(f) GDPR (Art. 21).',
          'You also have the right to lodge a complaint with a data protection supervisory authority (Art. 77 GDPR). The competent authority is typically the Bavarian Data Protection Commissioner (Bayerischer Landesbeauftragter für den Datenschutz), Wagmüllerstraße 18, 80538 Munich, Germany, https://www.datenschutz-bayern.de/',
          'For this and other privacy questions, you can contact us at any time using the address given in the imprint.',
        ],
      },
      {
        heading: '8. Retention and deletion',
        paragraphs: [
          'Project folders in data/projects/ stay on the local machine until you delete them there.',
          'The last-clip entry in LocalStorage stays until you delete it in the browser.',
          'Server log files at the host of the public website are deleted after the usual periods of the host.',
        ],
      },
      {
        heading: '9. Cookies and local storage (TDDDG)',
        paragraphs: [
          'This website does not set tracking cookies. LocalStorage only stores the last clip (id and name) so Continue works. That is technically necessary under § 25 (2) TDDDG. No cookie-banner consent is required for it.',
        ],
      },
    ],
  },
  licenses: {
    id: 'licenses',
    title: 'Licenses | Voicermoyzer',
    description: 'Licenses and credits for the software Voicermoyzer is built on.',
    h1: 'Licenses and credits',
    intro:
      'Voicermoyzer stands on open-source software. These are the main licenses and notices. Not a full list of every transitive package.',
    sections: [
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
          'Full text: https://opensource.org/licenses/MIT',
        ],
      },
    ],
  },
}

export const legalPages: Record<Locale, Record<LegalId, LegalPage>> = {
  de: legalDe,
  en: legalEn,
}
