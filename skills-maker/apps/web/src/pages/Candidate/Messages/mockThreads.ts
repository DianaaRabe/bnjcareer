// Mock dataset backing the Gmail replica. Shaped like the future `myApplicationEmails`
// GraphQL payload (one thread per application, replies nested) so swapping the source for
// the real query is a one-line change in Messages.tsx.

export type MailMessage = {
  id: string
  direction: 'SENT' | 'RECEIVED'
  authorName: string
  authorEmail: string
  toLabel: string
  dateLabel: string
  timeLabel: string
  /** Paragraphs — rendered one <p> each. */
  body: string[]
  attachment?: { name: string; sizeLabel: string }
}

export type MailThread = {
  id: string
  /** Company / recruiter shown in the list column. */
  correspondent: string
  subject: string
  snippet: string
  dateLabel: string
  unread: boolean
  starred: boolean
  important: boolean
  label?: { text: string; bg: string; fg: string }
  avatarColor: string
  messages: MailMessage[]
}

const CANDIDATE = { name: 'Fanilo Rakoto', email: 'fanilo.rakoto@gmail.com' }

export const CANDIDATE_IDENTITY = CANDIDATE

const CV = { name: 'CV_Fanilo_Rakoto.pdf', sizeLabel: '284 Ko' }

function application(company: string, role: string): string[] {
  return [
    'Bonjour,',
    `Votre offre de ${role} a immédiatement retenu mon attention : le périmètre décrit correspond très précisément à ce que je construis depuis trois ans, et la trajectoire de ${company} sur ce marché est exactement le type de contexte dans lequel je souhaite m'investir.`,
    `Au cours de mes expériences précédentes, j'ai piloté des projets de bout en bout — du cadrage avec les équipes métier jusqu'à la mise en production — dans des environnements où la rigueur et l'autonomie n'étaient pas négociables. C'est cette capacité à prendre un sujet et à le mener jusqu'au résultat que je souhaite mettre au service de vos équipes.`,
    'Vous trouverez mon CV en pièce jointe. Je reste naturellement disponible pour un échange à votre convenance afin de vous détailler mon parcours.',
    'Dans l’attente de votre retour, je vous prie d’agréer mes salutations les plus respectueuses.',
    `${CANDIDATE.name}\n06 12 34 56 78`,
  ]
}

export const MOCK_THREADS: MailThread[] = [
  {
    id: 'th-1',
    correspondent: 'Camille Lefèvre (Datalia)',
    subject: 'Candidature — Data Analyst',
    snippet:
      'Bonjour Fanilo, merci beaucoup pour votre candidature, votre profil nous intéresse. Seriez-vous disponible mardi…',
    dateLabel: '14:32',
    unread: true,
    starred: true,
    important: true,
    label: { text: 'Entretien', bg: '#e6f4ea', fg: '#137333' },
    avatarColor: '#1a73e8',
    messages: [
      {
        id: 'th-1-m1',
        direction: 'SENT',
        authorName: CANDIDATE.name,
        authorEmail: CANDIDATE.email,
        toLabel: 'camille.lefevre@datalia.fr',
        dateLabel: '6 nov. 2026',
        timeLabel: '09:12',
        body: application('Datalia', 'Data Analyst'),
        attachment: CV,
      },
      {
        id: 'th-1-m2',
        direction: 'RECEIVED',
        authorName: 'Camille Lefèvre',
        authorEmail: 'camille.lefevre@datalia.fr',
        toLabel: 'moi',
        dateLabel: '9 nov. 2026',
        timeLabel: '14:32',
        body: [
          'Bonjour Fanilo,',
          'Merci beaucoup pour votre candidature. Votre profil nous intéresse et nous aimerions échanger avec vous.',
          'Seriez-vous disponible mardi prochain à 11h pour un premier entretien en visioconférence (45 minutes environ) ? Si ce créneau ne convient pas, indiquez-moi vos disponibilités sur la semaine.',
          'Bien cordialement,',
          'Camille Lefèvre\nResponsable recrutement — Datalia',
        ],
      },
    ],
  },
  {
    id: 'th-2',
    correspondent: 'Recrutement Novaweb',
    subject: 'Candidature — Développeur Full-Stack',
    snippet:
      'Bonjour, nous avons bien reçu votre dossier. Une question avant d’aller plus loin : quelle est votre disponibilité…',
    dateLabel: '11:05',
    unread: true,
    starred: false,
    important: false,
    avatarColor: '#9334e6',
    messages: [
      {
        id: 'th-2-m1',
        direction: 'SENT',
        authorName: CANDIDATE.name,
        authorEmail: CANDIDATE.email,
        toLabel: 'recrutement@novaweb.io',
        dateLabel: '7 nov. 2026',
        timeLabel: '08:40',
        body: application('Novaweb', 'Développeur Full-Stack'),
        attachment: CV,
      },
      {
        id: 'th-2-m2',
        direction: 'RECEIVED',
        authorName: 'Recrutement Novaweb',
        authorEmail: 'recrutement@novaweb.io',
        toLabel: 'moi',
        dateLabel: '9 nov. 2026',
        timeLabel: '11:05',
        body: [
          'Bonjour,',
          'Nous avons bien reçu votre dossier et le relisons avec attention.',
          'Une question avant d’aller plus loin : quelle est votre disponibilité de prise de poste, et êtes-vous ouvert à un rythme hybride (3 jours sur site à Lyon) ?',
          'Merci d’avance,',
          'L’équipe recrutement — Novaweb',
        ],
      },
    ],
  },
  {
    id: 'th-3',
    correspondent: 'Groupe Mérian',
    subject: 'Candidature — Chef de projet digital',
    snippet:
      'Bonjour, nous vous remercions de l’intérêt porté au Groupe Mérian. Après étude de votre candidature, nous ne…',
    dateLabel: '8 nov.',
    unread: false,
    starred: false,
    important: false,
    label: { text: 'Refus', bg: '#fce8e6', fg: '#c5221f' },
    avatarColor: '#e8710a',
    messages: [
      {
        id: 'th-3-m1',
        direction: 'SENT',
        authorName: CANDIDATE.name,
        authorEmail: CANDIDATE.email,
        toLabel: 'rh@groupe-merian.fr',
        dateLabel: '4 nov. 2026',
        timeLabel: '10:03',
        body: application('le Groupe Mérian', 'Chef de projet digital'),
        attachment: CV,
      },
      {
        id: 'th-3-m2',
        direction: 'RECEIVED',
        authorName: 'Service RH',
        authorEmail: 'rh@groupe-merian.fr',
        toLabel: 'moi',
        dateLabel: '8 nov. 2026',
        timeLabel: '16:47',
        body: [
          'Bonjour,',
          'Nous vous remercions de l’intérêt que vous portez au Groupe Mérian.',
          'Après étude attentive de votre candidature, nous ne sommes pas en mesure de donner une suite favorable à votre demande pour ce poste. Nous conservons toutefois votre dossier pendant six mois et reviendrons vers vous si une opportunité correspond à votre profil.',
          'Nous vous souhaitons une pleine réussite dans vos recherches.',
          'Service Ressources Humaines — Groupe Mérian',
        ],
      },
    ],
  },
  {
    id: 'th-4',
    correspondent: 'talents@altimance.com',
    subject: 'Candidature — Business Analyst',
    snippet:
      'Bonjour, Votre offre de Business Analyst a immédiatement retenu mon attention : le périmètre décrit correspond…',
    dateLabel: '8 nov.',
    unread: false,
    starred: false,
    important: false,
    avatarColor: '#188038',
    messages: [
      {
        id: 'th-4-m1',
        direction: 'SENT',
        authorName: CANDIDATE.name,
        authorEmail: CANDIDATE.email,
        toLabel: 'talents@altimance.com',
        dateLabel: '8 nov. 2026',
        timeLabel: '07:55',
        body: application('Altimance', 'Business Analyst'),
        attachment: CV,
      },
    ],
  },
  {
    id: 'th-5',
    correspondent: 'contact@studio-korrigan.fr',
    subject: 'Candidature — Product Owner',
    snippet:
      'Bonjour, Votre offre de Product Owner a immédiatement retenu mon attention : le périmètre décrit correspond…',
    dateLabel: '7 nov.',
    unread: false,
    starred: true,
    important: false,
    avatarColor: '#d93025',
    messages: [
      {
        id: 'th-5-m1',
        direction: 'SENT',
        authorName: CANDIDATE.name,
        authorEmail: CANDIDATE.email,
        toLabel: 'contact@studio-korrigan.fr',
        dateLabel: '7 nov. 2026',
        timeLabel: '18:21',
        body: application('Studio Korrigan', 'Product Owner'),
        attachment: CV,
      },
    ],
  },
  {
    id: 'th-6',
    correspondent: 'rh@vertuo-conseil.fr',
    subject: 'Candidature — Consultant data',
    snippet:
      'Bonjour, Votre offre de Consultant data a immédiatement retenu mon attention : le périmètre décrit correspond…',
    dateLabel: '6 nov.',
    unread: false,
    starred: false,
    important: false,
    avatarColor: '#1967d2',
    messages: [
      {
        id: 'th-6-m1',
        direction: 'SENT',
        authorName: CANDIDATE.name,
        authorEmail: CANDIDATE.email,
        toLabel: 'rh@vertuo-conseil.fr',
        dateLabel: '6 nov. 2026',
        timeLabel: '14:02',
        body: application('Vertuo Conseil', 'Consultant data'),
        attachment: CV,
      },
    ],
  },
  {
    id: 'th-7',
    correspondent: 'jobs@helios-energie.fr',
    subject: 'Candidature — Analyste reporting',
    snippet:
      'Bonjour, Votre offre d’Analyste reporting a immédiatement retenu mon attention : le périmètre décrit correspond…',
    dateLabel: '5 nov.',
    unread: false,
    starred: false,
    important: true,
    avatarColor: '#7627bb',
    messages: [
      {
        id: 'th-7-m1',
        direction: 'SENT',
        authorName: CANDIDATE.name,
        authorEmail: CANDIDATE.email,
        toLabel: 'jobs@helios-energie.fr',
        dateLabel: '5 nov. 2026',
        timeLabel: '11:30',
        body: application('Helios Énergie', 'Analyste reporting'),
        attachment: CV,
      },
    ],
  },
  {
    id: 'th-8',
    correspondent: 'recrutement@lamartine-group.com',
    subject: 'Candidature — Assistant contrôle de gestion',
    snippet:
      'Bonjour, Votre offre d’Assistant contrôle de gestion a immédiatement retenu mon attention : le périmètre…',
    dateLabel: '4 nov.',
    unread: false,
    starred: false,
    important: false,
    avatarColor: '#c5221f',
    messages: [
      {
        id: 'th-8-m1',
        direction: 'SENT',
        authorName: CANDIDATE.name,
        authorEmail: CANDIDATE.email,
        toLabel: 'recrutement@lamartine-group.com',
        dateLabel: '4 nov. 2026',
        timeLabel: '09:18',
        body: application('Lamartine Group', 'Assistant contrôle de gestion'),
        attachment: CV,
      },
    ],
  },
  {
    id: 'th-9',
    correspondent: 'hello@brightpath.io',
    subject: 'Candidature — Growth Analyst',
    snippet:
      'Bonjour, Votre offre de Growth Analyst a immédiatement retenu mon attention : le périmètre décrit correspond…',
    dateLabel: '3 nov.',
    unread: false,
    starred: false,
    important: false,
    avatarColor: '#0b8043',
    messages: [
      {
        id: 'th-9-m1',
        direction: 'SENT',
        authorName: CANDIDATE.name,
        authorEmail: CANDIDATE.email,
        toLabel: 'hello@brightpath.io',
        dateLabel: '3 nov. 2026',
        timeLabel: '16:05',
        body: application('BrightPath', 'Growth Analyst'),
        attachment: CV,
      },
    ],
  },
  {
    id: 'th-10',
    correspondent: 'carrieres@banque-delmas.fr',
    subject: 'Candidature — Chargé d’études statistiques',
    snippet:
      'Bonjour, Votre offre de Chargé d’études statistiques a immédiatement retenu mon attention : le périmètre…',
    dateLabel: '2 nov.',
    unread: false,
    starred: false,
    important: false,
    avatarColor: '#3f51b5',
    messages: [
      {
        id: 'th-10-m1',
        direction: 'SENT',
        authorName: CANDIDATE.name,
        authorEmail: CANDIDATE.email,
        toLabel: 'carrieres@banque-delmas.fr',
        dateLabel: '2 nov. 2026',
        timeLabel: '08:47',
        body: application('la Banque Delmas', 'Chargé d’études statistiques'),
        attachment: CV,
      },
    ],
  },
]
