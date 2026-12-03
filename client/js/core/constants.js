export const APP_NAME = 'ArtiFile';

export const CONTACT = {
  facebook: 'https://www.facebook.com/OCABatStateUAlangilan',
  email: 'cultureandarts.alangilan@g.batstate-u.edu.ph',
  telephone: '425-0139; 425-0143 loc. 2016',
  office: 'Office of Culture and Arts, Batangas State University TNEU, Alangilan Campus'
};

export const GSUITE_DOMAIN = '@g.batstate-u.edu.ph';

export const STUDENT_TABS = [
  { id: 'profile', label: 'Profile', icon: 'user' },
  { id: 'pre', label: 'Pre-Audition', icon: 'file' },
  { id: 'post', label: 'Post-Audition', icon: 'files' },
  { id: 'certificate', label: 'Certificate', icon: 'certificate' },
  { id: 'manual', label: 'Manual', icon: 'book' },
  { id: 'forms', label: 'Forms', icon: 'forms' },
  { id: 'calendar', label: 'Calendar', icon: 'calendar' },
  { id: 'contact', label: 'Contact', icon: 'mail' }
];

export const FORMS_LIST = [
  'Audition Criteria for the Selection of Culture and Arts Performers',
  'PathFIT Exemption Form',
  'Certification for Expanded PathFIT Course Exemption',
  'Application for Stipend Form',
  'Culture and Arts Property Borrowing Form',
  'Request for Culture and Arts Presentation, Intermission',
  'Trainer Evaluation Form',
  'Audience Evaluation',
  "Performer's Profile Form",
  "Parent's Guardian's Consent Form (Waiver)"
];

export const OCA_LOGO = '/assets/images/logo-oca.png';

export const CULTURAL_GROUPS = [
  {
    name: 'BatStateU Ad Libitum Chorus',
    description: 'The resident choir of Batangas State University, The National Engineering University, Pablo Borbon and Alangilan Campus.',
    slogan: 'Voices United in Freedom, Resonate in Harmony',
    logoUrl: '/assets/images/ad-libitum.png',
    facebook: 'https://www.facebook.com/BSUAdlibitumChorus'
  },
  {
    name: 'BatStateU Dulaang Batangan',
    description: 'An organization that works to develop and enhance performing artists that uphold culture and arts.',
    slogan: 'Long Live Dulaang Batangan',
    logoUrl: '/assets/images/dulaang-batangan.png',
    facebook: 'https://www.facebook.com/DulaangBatangan'
  },
  {
    name: 'BatStateU-TNEU Band',
    description: 'The university band of BatStateU TNEU.',
    slogan: 'Bringing music to Pablo Borbon & Alangilan Campus!',
    logoUrl: '/assets/images/band.png',
    facebook: 'https://www.facebook.com/BatStateUBand'
  },
  {
    name: 'BatStateU-TNEU Indak Yaman Dance Varsity',
    description: 'The official dance varsity of Batangas State University - The National Engineering University, Alangilan Campus.',
    slogan: 'GROOVE OF THE BODY, LEAVING A LEGACY',
    logoUrl: '/assets/images/indak-yaman.png',
    facebook: 'https://www.facebook.com/profile.php?id=100084949457623'
  },
  {
    name: 'BatStateU-TNEU Rondalla',
    description: 'The resident rondalla of Batangas State University - The National Engineering University.',
    slogan: 'Strings of Unity',
    logoUrl: '/assets/images/rondalla.png',
    facebook: 'https://www.facebook.com/batstateu.tneurondalla'
  },
  {
    name: 'Diwayanis Dance Theater',
    description: 'Resident Folkdance Group of Batangas State University-The NEU. Established 2010.',
    slogan: 'Be a Diwata, Be a Bayani',
    logoUrl: '/assets/images/diwayanis.png',
    facebook: 'https://www.facebook.com/BatStateUDIWAYANIS'
  },
  {
    name: 'Sikha BatStateU-TNEU',
    description: 'Visual Arts Group under the Office of Culture and Arts (OCA) - Alangilan of Batangas State University, The National Engineering University - Alangilan Campus.',
    slogan: 'Kanlungan ng Sining, Pandayan ng Kultura',
    logoUrl: '/assets/images/sikha.png',
    facebook: 'https://www.facebook.com/sikha.batstateu'
  }
];

const normalizeCulturalGroupName = (name) => String(name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const CULTURAL_GROUP_NAMES_BY_KEY = new Map(
  CULTURAL_GROUPS.map(({ name }) => [normalizeCulturalGroupName(name), name])
);

[
  ['Indak Yaman Dance Varsity', 'BatStateU-TNEU Indak Yaman Dance Varsity'],
  ['BatStateU-TNEU Dulaang Batangan', 'BatStateU Dulaang Batangan'],
  ['BatStateU Rondalla', 'BatStateU-TNEU Rondalla'],
  ['BATSTATEU RONDALLA', 'BatStateU-TNEU Rondalla']
].forEach(([alias, name]) => {
  CULTURAL_GROUP_NAMES_BY_KEY.set(normalizeCulturalGroupName(alias), name);
});

export function getCulturalGroupName(name) {
  return CULTURAL_GROUP_NAMES_BY_KEY.get(normalizeCulturalGroupName(name)) || String(name || '');
}

export function sortCulturalGroups(groups) {
  const groupsByName = new Map();
  (Array.isArray(groups) ? groups : []).forEach((group) => {
    const name = getCulturalGroupName(group && group.name);
    if (name && !groupsByName.has(name)) groupsByName.set(name, { ...group, name });
  });

  const officialNames = new Set(CULTURAL_GROUPS.map(({ name }) => name));
  return [
    ...CULTURAL_GROUPS.map(({ name }) => groupsByName.get(name)).filter(Boolean),
    ...Array.from(groupsByName.values())
      .filter((group) => !officialNames.has(group.name))
      .sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }))
  ];
}

export const REQUIREMENT_TITLES = {
  waiver: "Waiver / Parent's Consent Form",
  parent_id: "Photocopy of Parent's ID with Three Specimen Signatures",
  performer_profile: "Performer's Profile"
};

export const YEAR_LEVELS = ['1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year'];

export const APPLICATION_STATUSES = ['PENDING', 'UNDER_REVIEW', 'ACCEPTED', 'REJECTED'];
