/* ==========================================================================
   ARGENTUM — single source of truth for content.
   Prices: real client prices (ZAR, from argentumbespoke.co.za).
   The Command Centre "Services & Pricing Manager" writes overrides to the
   store; AG.price() always reads live values via AGStore when present.
   ========================================================================== */
(function () {
  const IMG = (n) => `/wp-content/uploads/argentum/assets/photo/${n}.jpg`;

  const BIZ = {
    name: 'Argentum Bespoke Motorworks',
    founder: 'Matthew Nzimande',
    address: '83 Intersite Avenue, Unit 11, Flamingo Business Park, Durban, 4001',
    addressShort: '83 Intersite Avenue, Unit 11, Flamingo Business Park, Durban',
    phone: '+27 (31) 263-0001', phoneIntl: '+27312630001',
    bookings: ['073 810 4496', '079 338 5377'],
    whatsapp: '27738104496',
    email: 'info@argentumbespoke.co.za',
    instagram: 'https://www.instagram.com/argentum_za/',
    tiktok: 'https://www.tiktok.com/@argentum_za',
    facebook: 'https://www.facebook.com/',
    maps: 'https://www.google.com/maps/search/?api=1&query=83+Intersite+Avenue+Flamingo+Business+Park+Durban',
    // Hours are not listed on the website; placeholder until confirmed from Google Business profile.
    hours: [
      ['Monday – Friday', '08:00 – 17:00'],
      ['Saturday', '08:00 – 13:00'],
      ['Sunday & public holidays', 'Closed'],
    ],
    hoursNote: 'Hours to be confirmed with the workshop',
    warranty: '1-year warranty on all services',
  };

  const SIZES = [
    { id: 'hatch', label: 'Hatch', hint: 'Polo, Golf, 1 Series' },
    { id: 'sedan', label: 'Sedan', hint: '3 Series, C-Class, A4' },
    { id: 'suv', label: 'SUV', hint: 'X3, GLC, Q5, RX' },
    { id: 'lsuv', label: 'Large SUV', hint: 'X7, GLS, Range Rover, bakkie' },
  ];

  /* Categories → packages. `prices` keyed by size where the client publishes a difference.
     `from` true = published "from" price, final quote after inspection. Durations are estimates. */
  const SERVICES = [
    {
      id: 'ppf', slug: '/paint-protection-film/', name: 'Paint Protection Film', short: 'PPF',
      tag: 'Invisible armour', img: IMG('ppf-film'), hero: IMG('matte-headlight'),
      blurb: 'Self-healing, optically clear film that takes the stone chips, scratches and bird lime so your paint never has to.',
      packages: [
        { id: 'ppf-quarter', name: 'PPF — Quarter Frontal', price: { all: 10695 }, days: 1, covers: ['Front bumper', 'Leading edge of bonnet', 'Mirror caps', 'Headlights'] },
        { id: 'ppf-full-front', name: 'PPF — Full Frontal', price: { all: 21160 }, days: 2, covers: ['Full bonnet', 'Front bumper', 'Front wings', 'Mirrors', 'Headlights'], recommended: ['hatch', 'sedan'] },
        { id: 'ppf-full-body', name: 'PPF — Full Body Application', price: { hatch: 48875, sedan: 48875, suv: 56925, lsuv: 56925 }, from: { lsuv: true }, days: 5, covers: ['Every painted panel', 'Headlights & tail-lights', 'Door cups & sills', 'Optional film ceramic finish'], recommended: ['suv', 'lsuv'] },
      ],
    },
    {
      id: 'ceramic', slug: '/ceramic-coatings/', name: 'Ceramic Coatings', short: 'Ceramic',
      tag: 'Liquid glass', img: IMG('supercar-white'), hero: IMG('matte-side'),
      blurb: 'A hard, hydrophobic glass layer bonded to your clear coat. Deeper gloss, easier washing, real chemical resistance.',
      packages: [
        { id: 'cer-deluxe', name: 'Deluxe Ceramic Coating', price: { all: 5175 }, days: 1, covers: ['Wash & decontamination', 'Single-stage enhancement polish', 'Ceramic coating on paint'] },
        { id: 'cer-premier', name: 'Premier Ceramic Coating', price: { all: 10350 }, days: 2, covers: ['Full decontamination', 'Two-stage paint correction', 'Ceramic on paint & wheels faces'], recommended: ['hatch', 'sedan'] },
        { id: 'cer-diamond', name: 'Diamond Base Ceramic Protection', price: { all: 13225 }, days: 2, covers: ['Full decontamination', 'Multi-stage correction', 'Layered ceramic on paint', 'Glass & trim protection'], recommended: ['suv'] },
        { id: 'cer-platinum', name: 'Platinum Base Ceramic Protection', price: { all: 16100 }, days: 3, covers: ['Full decontamination', 'Multi-stage correction', 'Flagship layered ceramic', 'Wheels, glass, trim & interior'], recommended: ['lsuv'] },
      ],
    },
    {
      id: 'detailing', slug: '/detailing-paint-correction/', name: 'Detailing & Paint Correction', short: 'Detailing',
      tag: 'Mud to mirror', img: IMG('m4-matte'), hero: IMG('matte-led'),
      blurb: 'Decontamination and machine correction that removes swirls, haze and marring to bring the paint back to its truest finish.',
      packages: [
        { id: 'det-decon', name: 'Full Decontamination Detail', price: { all: 0 }, quote: true, days: 1, covers: ['Snow foam & two-bucket wash', 'Iron & tar removal', 'Clay bar', 'Sealant'] },
        { id: 'det-correction', name: 'Paint Correction', price: { all: 0 }, quote: true, days: 2, covers: ['Paint depth readings', 'Multi-stage machine polish', 'Swirl & hologram removal', 'Panel wipe & inspection'] },
      ],
    },
    {
      id: 'wrap', slug: '/vinyl-wraps/', name: 'Vinyl Wraps', short: 'Wraps',
      tag: 'Change everything', img: IMG('m4-matte'), hero: IMG('hero-1'),
      blurb: 'Premium cast vinyl in gloss, satin or matte. A full colour change that protects the original paint underneath.',
      packages: [
        { id: 'wrap-premium', name: 'Premium Vinyl Wrap', price: { all: 41975 }, from: { all: true }, days: 5, covers: ['Full colour change', 'Door shuts on request', 'Premium cast film', 'Hardware removed & refitted'] },
      ],
    },
    {
      id: 'aesthetics', slug: '/glass-interior/', name: 'Cosmetic, Glass & Interior', short: 'Aesthetics',
      tag: 'The finishing touches', img: IMG('ppf-film'), hero: IMG('beading-black'),
      blurb: 'Smoked lights, glass coating, leather and plastics protection and wheel coating — the details that finish a build.',
      packages: [
        { id: 'aes-smoked', name: 'Medium Smoked Lights — Full Front', price: { all: 1725 }, days: 1, covers: ['Medium smoked film', 'Headlights & fogs'] },
        { id: 'aes-leather', name: 'Leather & Plastics Coating', price: { all: 2875 }, days: 1, covers: ['Deep interior clean', 'Leather coating', 'Plastic & trim coating'] },
        { id: 'aes-glass', name: 'Glass Coating', price: { all: 1725 }, days: 1, covers: ['Glass decontamination', 'Hydrophobic glass coating', 'Windscreen & side glass'] },
      ],
    },
  ];
  /* services and packages added in WordPress → My Garage → Services */
  (window.AG_EXTRA_SERVICES || []).forEach((x) => {
    if (!x || !Array.isArray(x.packages)) return;
    const base = x.extends && SERVICES.find((s) => s.id === x.extends);
    if (base) x.packages.forEach((p) => { if (p && p.id && !base.packages.some((q) => q.id === p.id)) base.packages.push(p); });
    else if (x.id && x.packages.length && !SERVICES.some((s) => s.id === x.id)) SERVICES.push(x);
  });

  const ADDONS = [
    { id: 'add-glass', name: 'Glass coating', price: 1725 },
    { id: 'add-smoked', name: 'Medium smoked lights (full front)', price: 1725 },
    { id: 'add-leather', name: 'Leather & plastics coating', price: 2875 },
    { id: 'add-wheel', name: 'Full wheel coating', price: 0, quote: true },
    { id: 'add-filmceramic', name: 'Film ceramic coating over PPF', price: 0, quote: true, needs: 'ppf' },
    { id: 'add-decon', name: 'Full decontamination', price: 0, quote: true },
    { id: 'add-correction', name: 'Paint correction', price: 0, quote: true },
  ];

  const FLEET = [
    { id: 'cla', name: 'Mercedes CLA 220d', img: '/wp-content/uploads/argentum/assets/fleet/studio/mercedes-a.jpg', trans: 'Automatic', seats: 5, rate: 2380 },
    { id: 'corolla', name: 'Toyota Corolla', img: '/wp-content/uploads/argentum/assets/fleet/studio/corolla.jpg', trans: 'Automatic', seats: 5, rate: 850 },
    { id: 'baleno-a', name: 'Suzuki Baleno Auto', img: '/wp-content/uploads/argentum/assets/fleet/studio/baleno.jpg', trans: 'Automatic', seats: 5, rate: 590 },
    { id: 'quest-a', name: 'Toyota Corolla Quest Automatic', img: '/wp-content/uploads/argentum/assets/fleet/studio/corolla-quest.jpg', trans: 'Automatic', seats: 5, rate: 550 },
    { id: 'baleno-m', name: 'Suzuki Baleno Manual', img: '/wp-content/uploads/argentum/assets/fleet/studio/baleno.jpg', trans: 'Manual', seats: 5, rate: 490 },
    { id: 'quest-m', name: 'Toyota Corolla Quest Manual', img: '/wp-content/uploads/argentum/assets/fleet/studio/corolla-quest.jpg', trans: 'Manual', seats: 5, rate: 450 },
    { id: 'swift', name: 'Suzuki Swift', img: '/wp-content/uploads/argentum/assets/fleet/studio/swift.jpg', trans: 'Manual', seats: 5, rate: 420 },
    { id: 'atos', name: 'Hyundai Atos Manual', img: '/wp-content/uploads/argentum/assets/fleet/studio/atos.jpg', trans: 'Manual', seats: 4, rate: 300 },
  ];

  /* Case Files.
     `photos: true` = real Argentum photos of this vehicle are in /assets/img.
     The named Instagram projects (GLS 580, Lexus, 220d, X3, M550i, 4 Series, X1)
     have real reels on @argentum_za; stills for those still need to be supplied
     by the client, so they use `pending` and show the reel link instead. */
  const PROJECTS = [
    { id: 'gls580', brand: 'Mercedes-Benz', car: 'Mercedes-Benz GLS 580 4MATIC', services: ['detailing', 'ppf', 'ceramic', 'aesthetics'],
      steps: ['Full decontamination', 'Paint correction', 'Full-body paint protection film', 'Full leather coating', 'Full wheel coating', 'Film ceramic coating over PPF', 'Glass coating'],
      problem: 'A flagship SUV that needed every surface protected — paint, film, leather, wheels and glass — without losing a shred of its factory gloss.',
      days: 7, pending: true, reel: 'https://www.instagram.com/reel/DC4JqPkM_6k/', featured: true },
    { id: 'x5-ppf', brand: 'BMW', car: 'BMW X5 M Sport', services: ['ppf'], steps: ['Wash & decontamination', 'Panel prep', 'Full-body PPF installation', 'Edge sealing & curing', 'Quality check'],
      problem: 'Brand-new black paint — the least forgiving finish on the road — wrapped in film before its first highway stone chip.',
      days: 5, cover: IMG('m4-matte'), before: IMG('ppf-film'), after: IMG('m4-matte'), gallery: ['ppf-film', 'wash-gtr', 'headlight-black', 'm4-matte'].map(IMG), photos: true, featured: true },
    { id: 'x4-ppf', brand: 'BMW', car: 'BMW X4', services: ['ppf', 'detailing'], steps: ['Decontamination', 'Rear bumper removal', 'Full-body PPF', 'Hardware refit', 'Handover'],
      problem: 'A dealer-fresh X4 protected panel by panel, with bumpers removed so the film wraps every edge.',
      days: 5, cover: IMG('porsche-tail'), before: IMG('hero-3'), after: IMG('porsche-tail'), gallery: ['porsche-tail', 'hero-3', 'silhouette'].map(IMG), photos: true, featured: true },
    { id: 'm3', brand: 'BMW', car: 'BMW M3 Competition', services: ['ceramic', 'detailing'], steps: ['Snow foam & decon', 'Single-stage enhancement', 'Ceramic coating', 'Wheel coating', 'Curing'],
      problem: 'Frozen-grey paint and forged wheels that show every water spot — sealed under a hard ceramic layer.',
      days: 2, cover: IMG('hero-1'), before: IMG('matte-led'), after: IMG('m4-matte'), gallery: ['hero-1', 'matte-led', 'brake-rs6', 'm4-matte'].map(IMG), photos: true, featured: true },
    { id: 'golf8r', brand: 'Volkswagen', car: 'Volkswagen Golf 8 R', services: ['ppf', 'ceramic'], steps: ['Decontamination', 'Front-end PPF', 'Ceramic on remaining paint', 'Glass coating', 'Handover'],
      problem: 'Oryx-white paint and a low front end — PPF across the nose, ceramic everywhere else.',
      days: 3, cover: IMG('supercar-white'), before: IMG('ppf-film'), after: IMG('supercar-white'), gallery: ['ppf-film', 'matte-headlight', 'supercar-white', 'matte-side', 'porsche-rain'].map(IMG), photos: true, featured: true },
    { id: 'rangerover', brand: 'Land Rover', car: 'Range Rover Vogue', services: ['ceramic', 'detailing'], steps: ['Decontamination', 'Paint correction', 'Ceramic coating', 'Glass coating'],
      problem: 'Deep black paint brought back to a mirror and locked in with ceramic.', days: 3, cover: IMG('tunnel'), gallery: ['tunnel'].map(IMG), photos: true },
    { id: 'x7', brand: 'BMW', car: 'BMW X7', services: ['ppf'], steps: ['Bumper & grille removal', 'Panel prep', 'Full-front PPF', 'Refit & seal'],
      problem: 'Front end stripped down so the film could be tucked behind every edge of the grille and bumper.', days: 3, cover: IMG('brake-system'), gallery: ['brake-system', 'matte-mirror'].map(IMG), photos: true },
    { id: 'x3', brand: 'BMW', car: 'BMW X3 (G45)', services: ['ppf'], steps: ['Decontamination', 'Full-body PPF', 'Curing', 'Quality check'],
      problem: 'The all-new X3 protected in full-body paint protection film.', days: 5, cover: IMG('foam-x6'), gallery: ['foam-x6'].map(IMG), photos: true, reel: 'https://www.instagram.com/p/DCluNmTs5N0/' },
    { id: 'golf6', brand: 'Volkswagen', car: 'Volkswagen Golf 6 GTI', services: ['detailing', 'ceramic'], steps: ['Decontamination', 'Paint correction', 'Ceramic coating'],
      problem: 'A modern classic corrected and coated to look better than the day it left the showroom.', days: 2, cover: IMG('headlight-gray'), gallery: ['headlight-gray', 'porsche-tail'].map(IMG), photos: true },
    { id: 'cruiser', brand: 'Toyota', car: 'Toyota Urban Cruiser', services: ['ceramic'], steps: ['Wash & decon', 'Enhancement polish', 'Ceramic coating'],
      problem: 'A brand-new compact SUV given a ceramic shell from day one.', days: 1, cover: IMG('coupe-street'), gallery: ['coupe-street'].map(IMG), photos: true },
    { id: 'night-motion', brand: 'Toyota', car: 'Toyota Hilux Legend', services: ['ceramic', 'aesthetics'], steps: ['Decontamination', 'Ceramic coating', 'Glass coating'],
      problem: 'A working bakkie that still deserves to shine — coated for easy cleaning after every dirt road.', days: 2, cover: IMG('night-motion'), gallery: ['night-motion'].map(IMG), photos: true },
    { id: 'gwm', brand: 'GWM', car: 'GWM P-Series', services: ['ceramic', 'aesthetics'], steps: ['Decontamination', 'Ceramic coating', 'Smoked lights'],
      problem: 'Matte-grey bakkie, smoked lights and a ceramic finish for low-maintenance looks.', days: 2, cover: IMG('garage-porsche'), gallery: ['garage-porsche', 'coupe-street'].map(IMG), photos: true },
    { id: 'bmw220d', brand: 'BMW', car: 'BMW 220d', services: ['ppf'], steps: ['Decontamination', 'Full-body PPF'], problem: 'The all-new 220d in full-body paint protection film.', days: 4, pending: true, reel: 'https://www.instagram.com/reel/DCl73m4sOth/' },
    { id: 'm550i', brand: 'BMW', car: 'BMW M550i xDrive', services: ['ppf', 'ceramic'], steps: ['Decontamination', 'Protection'], problem: 'A V8 executive express protected for the long haul.', days: 4, pending: true },
    { id: '4series', brand: 'BMW', car: 'BMW 4 Series Coupé', services: ['ppf'], steps: ['Decontamination', 'Full-body PPF'], problem: 'Full-body PPF for a 4 Series Coupé.', days: 4, pending: true },
    { id: 'x1', brand: 'BMW', car: '2024 BMW X1', services: ['detailing', 'ceramic'], steps: ['Decontamination', 'Paint correction', 'Ceramic coating'], problem: 'Decontamination, paint correction and a ceramic coating.', days: 2, pending: true },
  ];

  const REVIEWS = [
    { name: 'Njabulo Mchunu', stars: 5, text: '7 star rated service. The team communicates, they deliver good quality. I am impressed!', source: 'Google' },
    // Further Google reviews to be pulled from the Google Business profile once access is granted.
  ];

  const FAQS = [
    { g: 'ppf', q: 'What is paint protection film?', a: 'PPF is a clear, flexible urethane film applied over your paint. It absorbs stone chips, light scratches, bird droppings and road grime, and its top layer self-heals light swirls with warmth from the sun or warm water.' },
    { g: 'ppf', q: 'Will I be able to see the film?', a: 'Applied properly, quality film is practically invisible. We wrap edges where the panel allows and finish with precise cuts so the car looks factory-fresh.' },
    { g: 'ppf', q: 'How long does a full-body PPF take?', a: 'Plan for around five working days for a full body, two days for a full frontal and one day for a quarter frontal. We give you an exact hand-back date when you reserve.' },
    { g: 'ceramic', q: 'What is the difference between PPF and ceramic?', a: 'PPF is a physical barrier that stops chips and scratches. Ceramic is a hard glass layer that adds gloss, water-repellence and chemical resistance but will not stop a stone chip. Many clients combine both: film on the impact zones and ceramic everywhere else — or film ceramic coating over the PPF.' },
    { g: 'ceramic', q: 'Which ceramic package should I choose?', a: 'Deluxe suits a newer car in good condition. Premier adds a proper correction. Diamond and Platinum add layered protection and coat wheels, glass, trim and interior. Ask the Concierge and it will recommend one for your car and how you use it.' },
    { g: 'ceramic', q: 'How should I wash a ceramic-coated car?', a: 'Use a pH-neutral shampoo, two buckets and a soft mitt. Avoid automatic brush washes. Your aftercare guide covers it step by step, and we offer maintenance washes.' },
    { g: 'detailing', q: 'Do I need paint correction before protection?', a: 'Protection locks in whatever is underneath. If the paint has swirls or haze, correcting it first means the finish you protect is the finish you love.' },
    { g: 'wrap', q: 'Will a wrap damage my paint?', a: 'No — a premium cast vinyl applied and removed professionally protects the original paint underneath.' },
    { g: 'general', q: 'Is there a warranty?', a: 'Yes. Every service carries a 1-year warranty. Your certificate lives in My Garage with its expiry date.' },
    { g: 'general', q: 'Can I get a car while mine is in the workshop?', a: 'Yes. Courtesy car hire is available while your vehicle is being upgraded, with no deposit required. Add it when you reserve.' },
    { g: 'general', q: 'Where are you?', a: '83 Intersite Avenue, Unit 11, Flamingo Business Park, Durban, 4001.' },
    { g: 'general', q: 'How do I track my car while it is with you?', a: 'Every booking gets a live build tracker in My Garage. You will see each stage — inspection, decontamination, correction, protection, curing, quality check — with photos from the team, and a WhatsApp or email at every stage change.' },
  ];

  const STAGES = ['Booked', 'Checked In', 'Inspection', 'Decontamination', 'Paint Correction', 'Protection Applied', 'Curing', 'Quality Check', 'Ready for Collection'];

  /* ---------- helpers ---------- */
  const fmt = (n) => 'R' + Math.round(n).toLocaleString('en-ZA').replace(/ /g, ',').replace(/\s/g, ',');
  const allPackages = () => SERVICES.flatMap((s) => s.packages.map((p) => ({ ...p, service: s.id, serviceName: s.name })));
  const pkg = (id) => allPackages().find((p) => p.id === id);
  const addon = (id) => ADDONS.find((a) => a.id === id);
  const service = (id) => SERVICES.find((s) => s.id === id);

  function priceOf(p, size) {
    const ov = window.AGStore && AGStore.priceOverride(p.id);
    const table = ov || p.price;
    if (!table) return 0;
    return table[size] != null ? table[size] : (table.all != null ? table.all : Object.values(table)[0]);
  }
  function minPrice(s) {
    const vals = s.packages.map((p) => priceOf(p, 'hatch')).filter((v) => v > 0);
    return vals.length ? Math.min(...vals) : 0;
  }
  function isFrom(p, size) { return !!(p.quote || (p.from && (p.from.all || p.from[size]))); }

  window.AG = { BIZ, SIZES, SERVICES, ADDONS, FLEET, PROJECTS, REVIEWS, FAQS, STAGES, IMG, fmt, allPackages, pkg, addon, service, priceOf, minPrice, isFrom };
})();
