export type ZooAudioLocale = 'en-IN' | 'ml-IN'

export type ZooAudioId =
  | 'macaque'
  | 'nilgiri-langur'
  | 'aviary'
  | 'sloth-bear'
  | 'lion'
  | 'emu'
  | 'rhino'
  | 'hippo'
  | 'spotted-deer'
  | 'gaur'
  | 'blackbuck'
  | 'leopard'
  | 'tiger'
  | 'crocodile'
  | 'butterfly'
  | 'ostrich'
  | 'swan'
  | 'sambar'
  | 'otter'
  | 'peafowl'
  | 'hyena'
  | 'common-langur'

export interface ZooAudioStopMeta {
  id: ZooAudioId
  exhibitIndex: number | null
  nameEn: string
  nameMl: string
  transcriptEn: string
  transcriptMl: string
}

export const ZOO_AUDIO_STOPS: readonly ZooAudioStopMeta[] = [
  {
    id: 'macaque',
    exhibitIndex: 0,
    nameEn: 'Lion-tailed macaque',
    nameMl: 'സിംഹവാലൻ കുരങ്ങ്',
    transcriptEn:
      'Look for the glossy black lion-tailed macaque framed by a bright silver mane. Native to the Western Ghats rainforests, it spends most of its day high in the canopy and takes its name from its tufted tail.',
    transcriptMl:
      'വെള്ളി നിറത്തിലുള്ള മുഖരോമങ്ങളുള്ള കറുത്ത സിംഹവാലൻ കുരങ്ങിനെ ശ്രദ്ധിക്കൂ. പശ്ചിമഘട്ട മഴക്കാടുകളിൽ കാണപ്പെടുന്ന ഇവ മരച്ചില്ലകളിലാണ് കൂടുതൽ സമയവും ചെലവഴിക്കുന്നത്.',
  },
  {
    id: 'nilgiri-langur',
    exhibitIndex: 1,
    nameEn: 'Nilgiri langur',
    nameMl: 'കരിങ്കുരങ്ങ്',
    transcriptEn:
      'The Nilgiri langur wears a golden-cream hood over deep black fur. Listen for its booming morning calls across the southern hills, where family troops forage for tender leaves and wild fruit.',
    transcriptMl:
      'കറുത്ത ശരീരവും സ്വർണ്ണനിറമുള്ള തലമുടിയും കരിങ്കുരങ്ങിന്റെ പ്രത്യേകതയാണ്. തളിരിലകളും കാട്ടുപഴങ്ങളുമാണ് പശ്ചിമഘട്ടത്തിൽ കാണപ്പെടുന്ന ഇവയുടെ പ്രധാന ഭക്ഷണം.',
  },
  {
    id: 'aviary',
    exhibitIndex: 2,
    nameEn: 'Aquatic aviary',
    nameMl: 'ജലപക്ഷി സങ്കേതം',
    transcriptEn:
      'Inside the aquatic aviary, pink flamingos and white pelicans wade across shallow sunlit pools. Notice how flamingos filter tiny algae with curved bills while pelicans scoop fish with deep throat pouches.',
    transcriptMl:
      'ജലപക്ഷി സങ്കേതത്തിലെ കുളത്തിൽ അരയന്നക്കൊക്കുകളെയും പെലിക്കനുകളെയും കാണാം. വളഞ്ഞ കൊക്കുകൾ കൊണ്ട് വെള്ളത്തിൽനിന്ന് ഭക്ഷണം അരിച്ചെടുക്കുന്ന ഇവയുടെ രീതി ഏറെ കൗതുകകരമാണ്.',
  },
  {
    id: 'sloth-bear',
    exhibitIndex: 3,
    nameEn: 'Sloth bear',
    nameMl: 'തേൻകരടി',
    transcriptEn:
      'Spot the creamy V-shaped collar across the chest of the shaggy sloth bear. Using strong curved claws and a long snout, sloth bears dig into termite mounds and climb for wild honey.',
    transcriptMl:
      'തേൻകരടിയുടെ നെഞ്ചിലെ വെള്ള നിറത്തിലുള്ള അടയാളം ശ്രദ്ധിച്ചു നോക്കൂ. നീണ്ട നഖങ്ങൾ ഉപയോഗിച്ച് ചിതൽപ്പുറ്റുകൾ മാന്താനും തേൻ ശേഖരിക്കാനും ഇവയ്ക്ക് കഴിയും.',
  },
  {
    id: 'lion',
    exhibitIndex: 4,
    nameEn: 'Lion',
    nameMl: 'സിംഹം',
    transcriptEn:
      'Here you see the royal lion resting beside its pride in the shaded enclosure. Males carry a thick chestnut mane for display and protection, while lions spend up to sixteen hours a day conserving energy.',
    transcriptMl:
      'തണലിൽ വിശ്രമിക്കുന്ന സിംഹത്തെയും കൂട്ടുകാരിയെയും ഇവിടെ കാണാം. ആൺസിംഹങ്ങളുടെ കട്ടിയുള്ള സട അവയ്ക്ക് ഗാംഭീര്യവും സംരക്ഷണവും നൽകുന്നു.',
  },
  {
    id: 'emu',
    exhibitIndex: 5,
    nameEn: 'Emu',
    nameMl: 'എമു',
    transcriptEn:
      'The emu is the second tallest bird in the world, standing over one and a half meters tall. Though flightless, its powerful three-toed legs carry it across open country at nearly fifty kilometers an hour.',
    transcriptMl:
      'ലോകത്തിലെ രണ്ടാമത്തെ വലിയ പക്ഷിയാണ് പറക്കാൻ കഴിവില്ലാത്ത എമു. ശക്തമായ കാലുകൾ ഉപയോഗിച്ച് മണിക്കൂറിൽ അൻപത് കിലോമീറ്റർ വേഗത്തിൽ ഇവയ്ക്ക് ഓടാൻ കഴിയും.',
  },
  {
    id: 'rhino',
    exhibitIndex: 6,
    nameEn: 'Greater one-horned rhino',
    nameMl: 'ഒറ്റക്കൊമ്പൻ കാണ്ടാമൃഗം',
    transcriptEn:
      'Look at the heavy armor-like skin folds and single ivory horn of the greater one-horned rhinoceros. Unlike tusks, a rhino horn is made of compacted keratin, the same natural protein found in hair and fingernails.',
    transcriptMl:
      'ഒറ്റക്കൊമ്പൻ കാണ്ടാമൃഗത്തിന്റെ കട്ടിയുള്ള ചർമ്മമടക്കുകളും കൊമ്പും ശ്രദ്ധിക്കൂ. എല്ലുകൊണ്ടല്ല, മറിച്ച് കെരാറ്റിൻ എന്ന നാരുകൾ ഉറച്ചാണ് ഇവയുടെ കൊമ്പ് രൂപപ്പെടുന്നത്.',
  },
  {
    id: 'hippo',
    exhibitIndex: 7,
    nameEn: 'Hippopotamus',
    nameMl: 'ഹിപ്പോപ്പൊട്ടാമസ്',
    transcriptEn:
      'Hippopotamuses spend sunny afternoons submerged up to their eyes and ears to stay cool. Despite their bulky shape, they walk along riverbeds underwater and graze on shore after dusk.',
    transcriptMl:
      'ചൂടിൽനിന്ന് രക്ഷനേടാൻ പകൽ മുഴുവൻ വെള്ളത്തിൽ മുങ്ങിക്കിടക്കുകയാണ് ഹിപ്പോകളുടെ ശീലം. രാത്രിയായാൽ കരയിലേക്ക് കയറി പുല്ല് മേയാനും ഇവ പുറത്തിറങ്ങാറുണ്ട്.',
  },
  {
    id: 'spotted-deer',
    exhibitIndex: 8,
    nameEn: 'Spotted deer',
    nameMl: 'പുള്ളിമാൻ',
    transcriptEn:
      'Watch the herd of chital, or spotted deer, grazing gracefully together. Their bright white spots blend into dappled sunlight beneath forest trees, while stags grow fresh antlers each year.',
    transcriptMl:
      'കൂട്ടമായി മേഞ്ഞുനടക്കുന്ന പുള്ളിമാനുകളെ നോക്കൂ. മരച്ചില്ലകൾക്കിടയിലെ വെളിച്ചത്തിൽ ഇവയുടെ വെള്ളപ്പുള്ളികൾ ശത്രുക്കളിൽനിന്ന് മറഞ്ഞുനിൽക്കാൻ സഹായിക്കുന്നു.',
  },
  {
    id: 'gaur',
    exhibitIndex: 9,
    nameEn: 'Indian gaur',
    nameMl: 'കാട്ടുപോത്ത്',
    transcriptEn:
      'The Indian gaur is the largest wild bovine on Earth, easily recognized by its massive shoulder ridge and crisp white stockings. Herds roam the forested slopes of Kerala, feeding on bamboo shoots, grass, and leaves.',
    transcriptMl:
      'ലോകത്തിലെ ഏറ്റവും വലിയ കാട്ടുപോത്താണ് ഇന്ത്യൻ ഗൗർ. കറുത്ത ശരീരവും കാലുകളിലെ വെള്ള നിറവുമുള്ള ഇവ കേരളത്തിലെ വനങ്ങളിൽ കൂട്ടമായി കാണപ്പെടുന്നു.',
  },
  {
    id: 'blackbuck',
    exhibitIndex: 10,
    nameEn: 'Blackbuck',
    nameMl: 'കൃഷ്ണമൃഗം',
    transcriptEn:
      'Notice the striking dark coat and sweeping ringed spiral horns of the male blackbuck. One of India’s fastest antelopes, a blackbuck can bound gracefully in leaps across open grasslands.',
    transcriptMl:
      'പിരിഞ്ഞ നീണ്ട കൊമ്പുകളുള്ള ആൺ കൃഷ്ണമൃഗത്തിന്റെ കറുത്ത നിറം ശ്രദ്ധിക്കൂ. ഇന്ത്യയിലെ ഏറ്റവും വേഗതയേറിയ മാൻ വർഗ്ഗങ്ങളിൽ ഒന്നാണ് കൃഷ്ണമൃഗം.',
  },
  {
    id: 'leopard',
    exhibitIndex: 11,
    nameEn: 'Indian leopard',
    nameMl: 'പുള്ളിപ്പുലി',
    transcriptEn:
      'Look closely at the golden coat patterned with dark rosettes on the Indian leopard. Leopards are master climbers, silent stalkers, and strong enough to haul heavy prey high into tree branches.',
    transcriptMl:
      'സ്വർണ്ണനിറത്തിലുള്ള ശരീരത്തിലെ കറുത്ത പൂക്കൾ പോലെയുള്ള പുള്ളികൾ പുള്ളിപ്പുലിയെ മനോഹരമാക്കുന്നു. മരങ്ങളിൽ അനായാസം കയറാനും നിശ്ശബ്ദമായി ഇരപിടിക്കാനും ഇവയ്ക്ക് പ്രത്യേക കഴിവുണ്ട്.',
  },
  {
    id: 'tiger',
    exhibitIndex: 12,
    nameEn: 'Bengal tiger',
    nameMl: 'ബംഗാൾ കടുവ',
    transcriptEn:
      'Every Bengal tiger carries a stripe pattern as unique as a human fingerprint. The bold orange and black stripes break up its outline among tall grass and forest shadows, making this big cat a stealthy swimmer and hunter.',
    transcriptMl:
      'ഓരോ ബംഗാൾ കടുവയുടെയും ശരീരത്തിലെ വരകൾ മനുഷ്യരുടെ വിരലടയാളം പോലെ വ്യത്യസ്തമാണ്. കാട്ടുപുല്ലുകൾക്കിടയിൽ മറഞ്ഞുനിൽക്കാനും നന്നായി നീന്താനും ഈ ശക്തനായ വേട്ടക്കാരന് സാധിക്കും.',
  },
  {
    id: 'crocodile',
    exhibitIndex: 13,
    nameEn: 'Crocodiles',
    nameMl: 'മുതലകൾ',
    transcriptEn:
      'Along the waterbank, marsh crocodiles bask motionless to absorb warmth from the morning sun. You may spot them resting with jaws parted, a natural way crocodiles release excess heat on land.',
    transcriptMl:
      'വെള്ളത്തിനരികിൽ വെയിൽ കായുന്ന മുതലകളെ ശ്രദ്ധിക്കൂ. ശരീരത്തിലെ ചൂട് നിയന്ത്രിക്കാനാണ് കരയിൽ കയറുമ്പോൾ ഇവ വായ തുറന്നുപിടിക്കുന്നത്.',
  },
  {
    id: 'butterfly',
    exhibitIndex: 14,
    nameEn: 'Butterfly park',
    nameMl: 'ചിത്രശലഭോദ്യാനം',
    transcriptEn:
      'Welcome to the butterfly park, alive with nectar flowers and fluttering wings. Kerala hosts more than three hundred butterfly species, each thriving on specific host plants right beside this garden path.',
    transcriptMl:
      'പൂന്തോട്ടത്തിന് മുകളിലൂടെ പറക്കുന്ന വർണ്ണാഭമായ ചിത്രശലഭങ്ങളെ നോക്കൂ. നൂറുകണക്കിന് ഇനം ചിത്രശലഭങ്ങളുടെ ആവാസകേന്ദ്രമാണ് കേരളത്തിലെ ഇത്തരം പൂന്തോട്ടങ്ങൾ.',
  },
  {
    id: 'ostrich',
    exhibitIndex: 15,
    nameEn: 'Ostrich',
    nameMl: 'ഒട്ടകപ്പക്ഷി',
    transcriptEn:
      'The ostrich is the world’s largest living bird, towering above every other exhibit on its long stride. Its eyes are larger than a billiard ball, giving it sharp vision across open plains, while speeds top seventy kilometers per hour.',
    transcriptMl:
      'ലോകത്തിലെ ഏറ്റവും വലിയ പക്ഷിയായ ഒട്ടകപ്പക്ഷിയെ ഇവിടെ കാണാം. നീണ്ട കഴുത്തും വേഗമേറിയ കാലുകളുമുള്ള ഇവയ്ക്ക് മണിക്കൂറിൽ എഴുപത് കിലോമീറ്ററിലധികം വേഗത്തിൽ ഓടാനാകും.',
  },
  {
    id: 'swan',
    exhibitIndex: null,
    nameEn: 'Zoo lake swans',
    nameMl: 'തടാകത്തിലെ അരയന്നങ്ങൾ',
    transcriptEn:
      'Across the tranquil Thiruvananthapuram Zoo lake, graceful white and black swans glide past the island trees. Swans pair closely and use long curved necks to reach submerged water plants below the surface.',
    transcriptMl:
      'മൃഗശാല തടാകത്തിലൂടെ നീന്തിനീങ്ങുന്ന വെള്ളയും കറുപ്പും അരയന്നങ്ങളെ നോക്കൂ. നീണ്ട കഴുത്തുകൾ ഉപയോഗിച്ച് വെള്ളത്തിനടിയിലുള്ള സസ്യങ്ങൾ ഭക്ഷിക്കുകയാണ് ഇവയുടെ ശീലം.',
  },
  {
    id: 'sambar',
    exhibitIndex: null,
    nameEn: 'Sambar deer',
    nameMl: 'മ്ലാവ്',
    transcriptEn:
      'The sambar is India’s largest forest deer, wearing a thick dark-brown coat and rugged three-tined antlers. Often found near wooded hill streams, sambar communicate alarm with sharp resonant barks.',
    transcriptMl:
      'ഇന്ത്യയിലെ ഏറ്റവും വലിയ കാട്ടുമാനാണ് കടുംതവിട്ട് നിറമുള്ള മ്ലാവ്. വലിയ കൊമ്പുകളുള്ള ആൺമ്ലാവുകൾ വനാന്തരങ്ങളിലെ ജലാശയങ്ങൾക്ക് സമീപം കാണപ്പെടുന്നു.',
  },
  {
    id: 'otter',
    exhibitIndex: null,
    nameEn: 'Asian otters',
    nameMl: 'നീർനായ്ക്കൾ',
    transcriptEn:
      'Watch the playful Asian small-clawed otters darting in and out of their shaded pond. Unlike most otters, they use nimble hand-like paws to feel under pebbles for crabs and shellfish.',
    transcriptMl:
      'കുളത്തിന് ചുറ്റും ഉത്സാഹത്തോടെ ഓടിക്കളിക്കുന്ന നീർനായ്ക്കളെ ശ്രദ്ധിക്കൂ. കൈകൾ പോലെയുള്ള ചെറിയ പാദങ്ങൾ ഉപയോഗിച്ച് കല്ലുകൾക്കിടയിൽനിന്ന് ഞണ്ടുകളെയും ചെറിയ ജീവികളെയും ഇവ പിടിക്കുന്നു.',
  },
  {
    id: 'peafowl',
    exhibitIndex: null,
    nameEn: 'Indian peafowl',
    nameMl: 'മയിൽ',
    transcriptEn:
      'Here struts India’s national bird, the Indian peafowl, flashing sapphire plumage and emerald tail feathers. Each iridescent eyespot shimmers through microscopic crystal structures rather than simple pigment.',
    transcriptMl:
      'ഇന്ത്യയുടെ ദേശീയ പക്ഷിയായ മയിലിന്റെ നീല നിറമുള്ള കഴുത്തും പീലിക്കണ്ണുകളും നോക്കൂ. വെളിച്ചത്തിന്റെ പ്രതിഫലനമാണ് മയിൽപ്പീലികൾക്ക് ഈ തിളങ്ങുന്ന വർണ്ണഭംഗി നൽകുന്നത്.',
  },
  {
    id: 'hyena',
    exhibitIndex: null,
    nameEn: 'Striped hyena',
    nameMl: 'കഴുതപ്പുലി',
    transcriptEn:
      'Notice the sloping back and dark vertical stripes of the nocturnal striped hyena. As skilled scavengers with powerful jaws, hyenas keep habitats clean and healthy across dry scrublands.',
    transcriptMl:
      'ചരിഞ്ഞ പുറകും കറുത്ത വരകളുമുള്ള കഴുതപ്പുലിയെ ശ്രദ്ധിക്കൂ. രാത്രികാലങ്ങളിൽ സഞ്ചരിക്കുന്ന ഇവ ശക്തമായ താടിയെല്ലുകൾ ഉള്ളവയാണ്.',
  },
  {
    id: 'common-langur',
    exhibitIndex: null,
    nameEn: 'Common langur',
    nameMl: 'ഹനുമാൻ കുരങ്ങ്',
    transcriptEn:
      'Along the botanical pathway lives the silvery-grey Hanuman langur with its dark face and long sweeping tail. Agile leapers, langurs balance effortlessly across high branches using their tails as a rudder.',
    transcriptMl:
      'ചാരനിറമുള്ള ശരീരവും കറുത്ത മുഖവുമുള്ള ഹനുമാൻ കുരങ്ങുകളെ ഇവിടെ കാണാം. നീണ്ട വാലിന്റെ സഹായത്തോടെ മരങ്ങൾക്കിടയിലൂടെ അതിവേഗം ചാടാൻ ഇവയ്ക്ക് കഴിയും.',
  },
]

export function zooAudioUrl(id: ZooAudioId, locale: ZooAudioLocale) {
  return `/map/zoo-audio/${id}/${locale}.mp3`
}

export function getZooAudioStop(id: ZooAudioId): ZooAudioStopMeta {
  return ZOO_AUDIO_STOPS.find((s) => s.id === id) ?? ZOO_AUDIO_STOPS[0]
}

export function getZooAudioStopByExhibit(exhibitIndex: number): ZooAudioStopMeta | undefined {
  return ZOO_AUDIO_STOPS.find((s) => s.exhibitIndex === exhibitIndex)
}
