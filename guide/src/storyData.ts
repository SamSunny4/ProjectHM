export type StopId = 'napier' | 'gallery' | 'palace'
export type Locale = 'en-IN' | 'ml-IN'

export interface WalkTrack {
  baseUrl: string
  demoUrl?: string
  transcript: string
}

export interface WalkStop {
  id: StopId
  name: string
  sourceUrl: string
  imageUrl: string
  tracks: Record<Locale, WalkTrack>
}

export interface Walk {
  version: string
  routeUrl: string
  stops: WalkStop[]
}

export interface MountOptions {
  walk: Walk
  stopId: StopId
  locale: Locale
}

export type MountFn = (element: HTMLElement, options: MountOptions) => () => void

export interface StoryCard {
  year: string
  titleEn: string
  titleMl: string
  captionEn: string
  captionMl: string
  accent: string
  imageUrl: string
  svgIcon: string
}

export interface StopStory {
  locationEn: string
  locationMl: string
  trackTitleEn: string
  trackTitleMl: string
  summaryEn: string
  summaryMl: string
  aboutEn: string
  aboutMl: string
  factEn: string
  factMl: string
  walkToNextEn: string
  walkToNextMl: string
  cards: StoryCard[]
}

export const STOP_STORIES: Record<StopId, StopStory> = {
  napier: {
    locationEn: 'Thiruvananthapuram, Kerala',
    locationMl: 'തിരുവനന്തപുരം, കേരളം',
    trackTitleEn: 'The Story of Napier Museum',
    trackTitleMl: 'നേപ്പിയർ മ്യൂസിയത്തിന്റെ കഥ',
    summaryEn:
      'A royal heritage museum blending Indo-Saracenic arches, timber gables and Kerala roofs.',
    summaryMl:
      'കേരളത്തിന്റെ പരമ്പരാഗത മേൽക്കൂരയും ഇൻഡോ-സാരസെനിക് ശൈലിയും ചേർന്ന ചരിത്ര മ്യൂസിയം.',
    aboutEn:
      'Completed in 1880 and designed by architect Robert Chisholm, Napier Museum combines pointed Gothic arches, natural cross-ventilation towers and vibrant local roof craft.',
    aboutMl:
      '1880-ൽ പൂർത്തിയായ നേപ്പിയർ മ്യൂസിയം രൂപകൽപ്പന ചെയ്തത് റോബർട്ട് ചിഷോമാണ്. കേരളീയ വാസ്തുശൈലിയും ഗോഥിക് കമാനങ്ങളും ഇവിടെ മനോഹരമായി സംയോജിക്കുന്നു.',
    factEn:
      'The museum was named after Lord Napier, the Governor of Madras (1866–1872), and cools its halls naturally through high pitched wooden roofs.',
    factMl:
      'മദ്രാസ് ഗവർണറായിരുന്ന ലോർഡ് നേപ്പിയറിന്റെ പേരിലാണ് ഈ മ്യൂസിയം അറിയപ്പെടുന്നത്. ഉയർന്ന മേൽക്കൂരകൾ ഉള്ളിൽ സ്വാഭാവിക തണുപ്പ് നൽകുന്നു.',
    walkToNextEn: '3 min · 240 m',
    walkToNextMl: '3 മിനിറ്റ് · 240 മീ',
    cards: [
      {
        year: 'c. 1880',
        titleEn: 'Public Opening',
        titleMl: 'പൊതുജനങ്ങൾക്കായി തുറന്നു',
        captionEn: 'Indo-Saracenic landmark unveiled in Travancore',
        captionMl: 'തിരുവിതാംകൂറിൽ മ്യൂസിയം തുറന്നു',
        accent: '#f59e0b',
        imageUrl: '/guide/story/napier-opening.jpg',
        svgIcon:
          '<svg viewBox="0 0 120 76" aria-hidden="true"><rect width="120" height="76" fill="#131c34"/><polygon points="22,48 60,20 98,48" fill="#b54535"/><rect x="30" y="48" width="60" height="22" fill="#eadbc2"/><polygon points="44,24 60,10 76,24" fill="#df5c45"/><rect x="54" y="54" width="12" height="16" fill="#1e1b4b"/></svg>',
      },
      {
        year: 'Architecture',
        titleEn: 'Polychrome Gables',
        titleMl: 'തടിയും ഓടുമേഞ്ഞ മേൽക്കൂരയും',
        captionEn: 'Steep terracotta roofs built for monsoon winds',
        captionMl: 'മഴയെയും കാറ്റിനെയും ചെറുക്കുന്ന മേൽക്കൂര',
        accent: '#69def5',
        imageUrl: '/guide/story/napier-gables.jpg',
        svgIcon:
          '<svg viewBox="0 0 120 76" aria-hidden="true"><rect width="120" height="76" fill="#0f2036"/><path d="M16 56 L60 18 L104 56 Z" fill="#a8382c"/><path d="M28 56 L60 28 L92 56" stroke="#fde68a" stroke-width="2.5" fill="none"/><line x1="60" y1="18" x2="60" y2="56" stroke="#fbbf24" stroke-width="2"/></svg>',
      },
      {
        year: 'Collection',
        titleEn: 'Chola Bronzes',
        titleMl: 'വെങ്കല ശില്പങ്ങളും കലാവസ്തുക്കളും',
        captionEn: 'Ancient sculptures, ivory carvings & temple lamps',
        captionMl: 'പുരാതന ശില്പങ്ങളും പൈതൃക ശേഖരവും',
        accent: '#8268ff',
        imageUrl: '/guide/story/napier-bronzes.jpg',
        svgIcon:
          '<svg viewBox="0 0 120 76" aria-hidden="true"><rect width="120" height="76" fill="#181633"/><circle cx="60" cy="36" r="20" fill="none" stroke="#f59e0b" stroke-width="2.5"/><circle cx="60" cy="32" r="8" fill="#fbbf24" opacity="0.8"/><path d="M46 58 Q60 40 74 58 Z" fill="#d97706"/></svg>',
      },
    ],
  },
  gallery: {
    locationEn: 'Museum Grounds · Quiet Alternative',
    locationMl: 'മ്യൂസിയം വളപ്പ് · ശാന്തമായ ഗാലറി',
    trackTitleEn: 'Light & Line at Sree Chithra',
    trackTitleMl: 'ശ്രീചിത്ര ആർട്ട് ഗാലറി',
    summaryEn:
      'Opened in 1935 to showcase Raja Ravi Varma’s canvases and classical Indian painting schools.',
    summaryMl:
      '1935-ൽ തുറന്ന ഈ ഗാലറി രാജാ രവിവർമ്മയുടെ അമൂല്യ ചിത്രങ്ങൾക്ക് പ്രശസ്തമാണ്.',
    aboutEn:
      'Set quietly north of Napier Museum, the gallery invites unhurried looking across oil portraits, Mysore and Tanjore panels, and serene garden verandas.',
    aboutMl:
      'നേപ്പിയർ മ്യൂസിയത്തിന് വടക്കായി ശാന്തമായ അന്തരീക്ഷത്തിൽ സ്ഥിതി ചെയ്യുന്ന ഇവിടെ രവിവർമ്മ ചിത്രങ്ങളും ഭാരതീയ ചിത്രകലാ പാരമ്പര്യങ്ങളും കാണാം.',
    factEn:
      'Notice how Raja Ravi Varma guided the viewer’s eye through drapery highlights and warm facial lighting.',
    factMl:
      'രാജാ രവിവർമ്മ ചിത്രങ്ങളിലെ വെളിച്ചത്തിന്റെയും നിഴലിന്റെയും വിന്യാസം കാണികളെ ചിത്രത്തിന്റെ കേന്ദ്രത്തിലേക്ക് നയിക്കുന്നു.',
    walkToNextEn: '5 min · 380 m',
    walkToNextMl: '5 മിനിറ്റ് · 380 മീ',
    cards: [
      {
        year: '1935',
        titleEn: 'Gallery Founding',
        titleMl: '1935-ലെ തുടക്കം',
        captionEn: 'Opened for public art appreciation in Trivandrum',
        captionMl: 'തിരുവനന്തപുരത്തെ കലാപ്രേമികൾക്കായി തുറന്നു',
        accent: '#4ce6a6',
        imageUrl: '/guide/story/gallery-founding.jpg',
        svgIcon:
          '<svg viewBox="0 0 120 76" aria-hidden="true"><rect width="120" height="76" fill="#0c2630"/><rect x="20" y="34" width="80" height="28" fill="#e6dbc4"/><polygon points="14,34 60,16 106,34" fill="#9c3f31"/><rect x="50" y="42" width="20" height="20" fill="#0f2f3d"/></svg>',
      },
      {
        year: 'Masterworks',
        titleEn: 'Raja Ravi Varma',
        titleMl: 'രാജാ രവിവർമ്മ',
        captionEn: 'Expressive oil portraits & epic scenes',
        captionMl: 'പ്രശസ്ത എണ്ണച്ചായാചിത്രങ്ങൾ',
        accent: '#fbbf24',
        imageUrl: '/guide/story/gallery-ravivarma.jpg',
        svgIcon:
          '<svg viewBox="0 0 120 76" aria-hidden="true"><rect width="120" height="76" fill="#171b30"/><rect x="34" y="14" width="52" height="48" rx="3" fill="#92400e"/><rect x="40" y="20" width="40" height="36" fill="#1e293b"/><circle cx="60" cy="36" r="12" fill="#fbbf24" opacity="0.85"/></svg>',
      },
      {
        year: 'Calm Stop',
        titleEn: 'Unhurried Viewing',
        titleMl: 'ശാന്തമായ കാഴ്ചാനുഭവം',
        captionEn: 'Lower crowd density steps away from Napier',
        captionMl: 'തിരക്കില്ലാതെ ചിത്രങ്ങൾ ആസ്വദിക്കാം',
        accent: '#69def5',
        imageUrl: '/guide/story/gallery-calm.jpg',
        svgIcon:
          '<svg viewBox="0 0 120 76" aria-hidden="true"><rect width="120" height="76" fill="#0d2332"/><circle cx="60" cy="38" r="18" fill="#4ce6a6" opacity="0.22"/><circle cx="60" cy="38" r="8" fill="#4ce6a6"/></svg>',
      },
    ],
  },
  palace: {
    locationEn: 'Kanakakkunnu Hilltop · Walk & Audio Only',
    locationMl: 'കനകക്കുന്ന് · തുറന്ന വേദിയും പൂന്തോട്ടവും',
    trackTitleEn: 'Evenings at Kanakakkunnu Palace',
    trackTitleMl: 'കനകക്കുന്ന് കൊട്ടാര സന്ധ്യകൾ',
    summaryEn:
      'Red-brick Travancore heritage grounds famed for classical dance and open-air cultural evenings.',
    summaryMl:
      'ശാസ്ത്രീയ നൃത്തങ്ങൾക്കും സാംസ്കാരിക സന്ധ്യകൾക്കും പേരുകേട്ട കനകക്കുന്ന് കൊട്ടാര വളപ്പ്.',
    aboutEn:
      'Perched just east of the museum compound, Kanakakkunnu’s sweeping lawns and Nishagandhi amphitheatre host seasonal classical music and dance festivals.',
    aboutMl:
      'മ്യൂസിയം വളപ്പിന് കിഴക്കായി സ്ഥിതി ചെയ്യുന്ന കനകക്കുന്ന് കൊട്ടാരവും നിശാഗന്ധി വേദിയും കേരളത്തിലെ പ്രധാന കലോത്സവങ്ങൾക്ക് വേദിയാകുന്നു.',
    factEn:
      'Admission to the outdoor palace grounds requires no timed city-pass ticket—simply stroll the grounds and listen.',
    factMl:
      'കൊട്ടാര വളപ്പിലെ നടത്തത്തിനും ഓഡിയോ ഗൈഡിനും പ്രത്യേക ടിക്കറ്റ് ആവശ്യമില്ല.',
    walkToNextEn: '5 min · 350 m',
    walkToNextMl: '5 മിനിറ്റ് · 350 മീ',
    cards: [
      {
        year: 'Heritage',
        titleEn: 'Travancore Facade',
        titleMl: 'ചെങ്കൽ കൊട്ടാരം',
        captionEn: 'Red brick colonnades crowned by terraced lawns',
        captionMl: 'തിരുവിതാംകൂർ കാലഘട്ടത്തിലെ വാസ്തുവിദ്യ',
        accent: '#ff7892',
        imageUrl: '/guide/story/palace-facade.jpg',
        svgIcon:
          '<svg viewBox="0 0 120 76" aria-hidden="true"><rect width="120" height="76" fill="#1b1433"/><rect x="20" y="32" width="80" height="28" fill="#a84136"/><polygon points="16,32 60,16 104,32" fill="#7c2d12"/><rect x="52" y="42" width="16" height="18" fill="#fbbf24" opacity="0.8"/></svg>',
      },
      {
        year: 'Performance',
        titleEn: 'Classical Dance',
        titleMl: 'ശാസ്ത്രീയ നൃത്തവേദി',
        captionEn: 'Stage lights, ankle bells & evening ragas',
        captionMl: 'നിശാഗന്ധിയിലെ സംഗീത-നൃത്ത രാവുകൾ',
        accent: '#a855f7',
        imageUrl: '/guide/story/palace-dance.jpg',
        svgIcon:
          '<svg viewBox="0 0 120 76" aria-hidden="true"><rect width="120" height="76" fill="#171130"/><path d="M24 58 Q60 18 96 58" fill="none" stroke="#c084fc" stroke-width="3"/><circle cx="60" cy="40" r="10" fill="#a855f7" opacity="0.7"/></svg>',
      },
      {
        year: 'Loop End',
        titleEn: 'Return to Napier',
        titleMl: 'മടക്കയാത്ര',
        captionEn: 'Shaded avenue back to the museum gate',
        captionMl: 'മരത്തണലിലൂടെ നേപ്പിയറിലേക്ക് മടക്കം',
        accent: '#69def5',
        imageUrl: '/guide/story/palace-return.jpg',
        svgIcon:
          '<svg viewBox="0 0 120 76" aria-hidden="true"><rect width="120" height="76" fill="#0d1b33"/><path d="M22 48 C42 24, 78 24, 98 48" fill="none" stroke="#69def5" stroke-width="3" stroke-dasharray="6 4"/><circle cx="98" cy="48" r="5" fill="#69def5"/></svg>',
      },
    ],
  },
}
