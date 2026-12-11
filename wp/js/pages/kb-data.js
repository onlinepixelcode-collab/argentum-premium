/* Knowledge base: AG.FAQS plus extra answers. Shared by /knowledge-base/ (and /page-not-found/ if it loads it). */
(function () {
  const fleetFrom = Math.min(...AG.FLEET.map((c) => c.rate));
  const P = (id) => AG.pkg(id);
  const days = (id) => (P(id) || {}).days;
  const cancel = (window.AGStore && AGStore.settings().cancellation) || 'Free changes up to 48 hours before drop-off.';
  const deposit = window.AGStore && AGStore.settings().deposit && AGStore.settings().deposit.enabled;

  const EXTRA = [
    { g: 'ppf', q: 'Does paint protection film really self-heal?', a: 'Yes. Quality PPF has an elastomeric top coat. Light swirls and wash marks in the film level out with heat from the sun or warm water. Deep cuts through the film will not heal, but the paint underneath stays protected.' },
    { g: 'ppf', q: 'Can PPF be removed later?', a: 'Yes. Professionally removed film comes off without harming healthy factory paint. If you want film replaced or removed, we handle it in the workshop.' },
    { g: 'ppf', q: 'Should I choose quarter, full frontal or full body?', a: `Quarter frontal (${AG.fmt(AG.priceOf(P('ppf-quarter'), 'hatch'))}) covers the bumper, bonnet leading edge, mirrors and lights. Full frontal (${AG.fmt(AG.priceOf(P('ppf-full-front'), 'hatch'))}) covers the whole nose of the car, where most chips happen. Full body covers every painted panel and is the choice for new cars, dark colours and long highway use.` },
    { g: 'ceramic', q: 'Will ceramic coating stop scratches and stone chips?', a: 'No. Ceramic is very hard and resists light marring and chemical etching, but it is a thin layer and will not stop a stone chip or a key scratch. For impact protection, use PPF on the high-risk areas.' },
    { g: 'ceramic', q: 'Can ceramic go over PPF?', a: 'Yes. We offer film ceramic coating over PPF. It makes the film glossier, more hydrophobic and easier to keep clean.' },
    { g: 'ceramic', q: 'How long does a ceramic coating take?', a: `One day for Deluxe, about two days for Premier and Diamond, and around three days for Platinum, because the paint is corrected before it is coated and the coating needs time to cure.` },
    { g: 'detailing', q: 'How long does paint correction take, and what does it cost?', a: `Plan for around ${days('det-correction')} days. The cost depends on the paint's condition, so correction is quoted after we inspect the car and take paint depth readings.` },
    { g: 'detailing', q: 'What is a decontamination detail?', a: 'A deep wash that removes what normal washing leaves behind: snow foam and two-bucket wash, iron fallout and tar removal, and a clay bar, finished with a sealant. It is also the maintenance wash we recommend every few months.' },
    { g: 'wrap', q: 'How long does a full wrap take?', a: `Around ${days('wrap-premium')} working days. Hardware such as handles, badges and lights is removed and refitted so the film wraps cleanly around edges.` },
    { g: 'wrap', q: 'Can I preview a colour before I commit?', a: 'Yes. Try finishes and colours on a car in the Workshop, our 3D configurator, then visit and we will show you physical swatches in daylight.' },
    { g: 'booking', q: 'How do I book?', a: 'Reserve online in under a minute: choose your vehicle, service, add-ons and a drop-off date. You get a confirmation on WhatsApp and/or email straight away, and your booking appears in My Garage.' },
    { g: 'booking', q: 'Are the prices on the site final?', a: 'Published prices are real workshop prices. Some are shown as "from" because the final figure depends on vehicle size and condition. Those are confirmed as a final quote after inspection, before any work begins.' },
    { g: 'booking', q: 'Do I need to pay a deposit to reserve?', a: deposit ? 'A deposit is shown clearly before you confirm your reservation.' : 'Not at the moment. Reservations do not require a deposit. If that ever changes, it will be shown clearly before you confirm.' },
    { g: 'booking', q: 'Can I change or cancel my booking?', a: `${cancel} Change it in My Garage, reply to your confirmation on WhatsApp, or call the workshop.` },
    { g: 'booking', q: 'What do I need for a courtesy car?', a: `A valid driver's licence. There is no deposit. Courtesy cars start from ${AG.fmt(fleetFrom)} per day (excl. VAT) and are subject to availability on your dates. Tick "Courtesy car" when you reserve.` },
    { g: 'general', q: 'Do you work on bakkies and large SUVs?', a: 'Yes. Pricing and timing adjust for size: hatch, sedan, SUV and large SUV or bakkie. Hilux and GWM P-Series bakkies are in our case files.' },
    { g: 'general', q: 'What are your hours?', a: `${AG.BIZ.hours.map((h) => h.join(': ')).join(' · ')}. ${AG.BIZ.hoursNote}.` },
  ];

  const GROUPS = [
    { id: 'ppf', name: 'Paint protection film' },
    { id: 'ceramic', name: 'Ceramic coatings' },
    { id: 'detailing', name: 'Detailing & correction' },
    { id: 'wrap', name: 'Vinyl wraps' },
    { id: 'booking', name: 'Booking & courtesy cars' },
    { id: 'general', name: 'Warranty & general' },
  ];
  window.AGKB = { GROUPS, ITEMS: AG.FAQS.concat(EXTRA).sort((a, b) => GROUPS.findIndex((g) => g.id === a.g) - GROUPS.findIndex((g) => g.id === b.g)) };
})();
