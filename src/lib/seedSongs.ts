import { Song } from '../types';

export const SEED_SONGS: Song[] = [
  {
    id: 'seed-te-1',
    title: 'ఆరాధనకు యోగ్యుడా (Aradhanaku Yogyuda)',
    singers: 'AFM Worship Team',
    language: 'Bilingual',
    preferredFormat: 'grouped',
    createdAt: Date.now() - 86400000 * 3,
    updatedAt: Date.now() - 86400000 * 3,
    lyrics: `Pallavi
ఆరాధనకు యోగ్యుడా యేసయ్యా
స్తుతులకు పాత్రుడా నా రాజా
నీ కృపయే నా ఆధారం
నీ ప్రేమయే నా ప్రాణం

Charanam 1
చీకటిలో నా వెలుగువై
కష్టాలలో నా తోడువై
నీవు నన్ను నడిపితివి
నిత్యజీవం ఇచ్చితివి

Charanam 2
నీ నామమే నా బలము
నీ వాక్యమే నా మార్గము
జీవకాలమంతా నిన్నే
స్తుతించెదను యేసయ్యా

Chorus
హల్లెలూయా హల్లెలూయా
మహిమ నీకే యేసయ్యా
Hallelujah Hallelujah
All glory be to You`,
  },
  {
    id: 'seed-en-1',
    title: 'Way Maker',
    singers: 'Sinach / Leeland',
    language: 'English',
    preferredFormat: 'grouped',
    createdAt: Date.now() - 86400000 * 2,
    updatedAt: Date.now() - 86400000 * 2,
    lyrics: `Verse 1
You are here, moving in our midst
I worship You, I worship You
You are here, working in this place
I worship You, I worship You

Chorus
Way maker, miracle worker
Promise keeper, light in the darkness
My God, that is who You are

Verse 2
You are here, touching every heart
I worship You, I worship You
You are here, healing every heart
I worship You, I worship You

Bridge
Even when I don't see it, You're working
Even when I don't feel it, You're working
You never stop, You never stop working`,
  },
  {
    id: 'seed-te-plain',
    title: 'యేసయ్య నా ప్రాణమా (Plain Lines Sample)',
    singers: 'Congregation',
    language: 'Telugu',
    preferredFormat: 'line',
    createdAt: Date.now() - 86400000,
    updatedAt: Date.now() - 86400000,
    lyrics: `యేసయ్య నా ప్రాణమా నా జీవిత ఆధారా
నీవు లేని క్షణమైనా నే జీవించలేనయ్యా
నీ ప్రేమ ఎంతో మధురము నీ కృప ఎంతో గొప్పది
నిత్యము నిన్నే స్తుతించెద నా రక్షకా యేసయ్యా`,
  },
];
