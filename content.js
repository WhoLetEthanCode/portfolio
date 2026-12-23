/* ───────────────────────────────────────────────────────────────
   EVERYTHING ON THE GLOBE LIVES IN THIS FILE.

   To add something:
     1. If its place isn't in `places` yet, add it (name, lat, lng).
     2. Add a line to `items`.

   kind : 'marketing' | 'consulting' | 'video' | 'job'
   bev  : true if it should show under the "Beverages" filter
   text : your long text. Use `backticks`; a blank line starts a new
          paragraph, and a line starting with "- " becomes a bullet.
   Optional: youtube:'VIDEO_ID', short:true, link:'https://…',
             img:'img/file.jpg', gallery:['img/a.jpg', …], when:'2024'
   ─────────────────────────────────────────────────────────────── */

export const links = {
  linkedin: 'https://www.linkedin.com/in/ethan-willick/',
  resume: '',               // e.g. 'files/resume.pdf'; the button appears once this is filled in
};

export const places = {
  boston:       { name: 'Boston, Massachusetts', lat: 42.36, lng: -71.06, home: true },
  breese:       { name: 'Breese, Illinois', lat: 38.61, lng: -89.53 },
  carlyle:      { name: 'Carlyle, Illinois', lat: 38.61, lng: -89.37 },
  missouri:     { name: 'Missouri, United States', lat: 38.2, lng: -92.75 },
  waco:         { name: 'Waco, Texas', lat: 31.55, lng: -97.15 },
  stlouis:      { name: 'St. Louis, Missouri', lat: 38.63, lng: -90.2 },
  sanfrancisco: { name: 'San Francisco, California', lat: 37.77, lng: -122.42 },
  toronto:      { name: 'Clearly Canadian', lat: 43.65, lng: -79.38 },   // easter egg: it's Toronto
  buenosaires:  { name: 'Buenos Aires, Argentina', lat: -34.6, lng: -58.38 },
  london:       { name: 'London, United Kingdom', lat: 51.51, lng: -0.13 },
  leuven:       { name: 'Leuven, Belgium', lat: 50.88, lng: 4.7 },
  berlin:       { name: 'Berlin, Germany', lat: 52.52, lng: 13.4 },
  munich:       { name: 'Munich, Germany', lat: 48.14, lng: 11.58 },
  prague:       { name: 'Prague, Czech Republic', lat: 50.08, lng: 14.43 },
  copenhagen:   { name: 'Copenhagen, Denmark', lat: 55.68, lng: 12.57 },
  johannesburg: { name: 'Johannesburg, South Africa', lat: -26.2, lng: 28.05 },
  kabul:        { name: 'Kabul, Afghanistan', lat: 34.55, lng: 69.21 },
  mumbai:       { name: 'Mumbai, India', lat: 19.08, lng: 72.88 },
  hyderabad:    { name: 'Hyderabad, India', lat: 17.39, lng: 78.49 },
  seoul:        { name: 'Seoul, South Korea', lat: 37.57, lng: 126.98 },
  nemo:         { name: 'Point Nemo', lat: -48.88, lng: -123.39 },   // things without a place
};

const doc = id => `https://docs.google.com/document/d/${id}/edit?usp=sharing`;

export const items = [
  /* ── Marketing ── */
  { place: 'breese', kind: 'marketing', bev: true, title: 'Advertisements I designed for Excel Bottling Company',
    link: 'files/excel-advertisements.pdf', img: 'img/ads.jpg',
    gallery: [1, 2, 3, 4, 9, 10, 11, 12, 13].map(n => `img/ad-${n}.jpg`), text: `` },
  { place: 'breese', kind: 'marketing', also: 'video', bev: true, title: 'Excel Bottling Company Factory tour I helped Direct, Edit, and Produced',
    youtube: 'Xl9Lo6q0IuA', text: `` },
  { place: 'berlin', kind: 'marketing', bev: true, title: 'Senior Thesis - Creating a Beverage Start-up',
    link: doc('1clqmeWpiAKVKgTm-UV-qym5sylss6RbJs7amuv5WUI4'), img: 'img/thesis.jpg', text: `` },

  /* ── Consulting ── */
  { place: 'mumbai', kind: 'consulting', bev: true, title: 'Analysis of the growth of Budweiser Beats, an Indian non-alcoholic beverage',
    link: doc('1N9i8EQd4_7pfP_zwu5I4KEjI35SUG3y5XHLsv-GU01k'), img: 'img/beats.jpg', text: `` },
  { place: 'mumbai', kind: 'consulting', bev: true, title: 'Report: Indian Non-Alcoholic Beer Market Gap Analysis',
    link: doc('1N9i8EQd4_7pfP_zwu5I4KEjI35SUG3y5XHLsv-GU01k'), img: 'img/gap.jpg', text: `` },
  { place: 'leuven', kind: 'consulting', bev: true, title: 'AB InBev Revenue Forecasting with Triple Exponential Smoothing',
    link: doc('1EXPfXiss5kwlbxCjTOEKQVurPbjPuq05Gf9u4PT5tIs'), img: 'img/forecast.jpg', text: `` },
  { place: 'buenosaires', kind: 'consulting', bev: true, title: 'Aluminum Bottle Re-Design',
    link: doc('12VRzNSiOyywrPnqaCLUGfkzSv6Wtg5aX-ba4xBCcC9o'), img: 'img/bottle.jpg', text: `` },
  { place: 'hyderabad', kind: 'consulting', bev: true, title: 'Operational Analysis of Waltair, a local Indian Coffee shop we worked with',
    link: doc('1GQDY5uCOL5GUUgEjrI72paR3TO2xkk6AlvyqgkNUwy0'), img: 'img/waltair.jpg', text: `` },
  { place: 'johannesburg', kind: 'consulting', bev: true, title: 'AB InBev M&A with SAB Miller Financial Analysis',
    link: doc('1-BD18yVSSlvHy0AAeeCkyAaKsLRIGcr3ZffvapRJHIc'), img: 'img/sabmiller.jpg', text: `` },
  { place: 'copenhagen', kind: 'consulting', bev: true, title: 'Carlsberg Organizational Structure Analysis',
    link: doc('1bU82cbn2ZXx-EL2-7ZgZcyJUiBJZON1mMj1iDKfGXdg'), img: 'img/carlsberg.jpg', text: `` },
  { place: 'seoul', kind: 'consulting', title: 'Report: Emirates Airlines Social Marketing in Korea',
    link: doc('1kKitGEGY9-F9NfiOpKOweJFnbBXHFf0jPVvRtKgobcA'), img: 'img/emirates.jpg', text: `` },
  { place: 'kabul', kind: 'consulting', title: 'Report: McDonalds in Afghanistan',
    link: doc('1HiZW4EoxCXMa618TIO_RfQp82eY2oPLG0NRBGHI1wTs'), img: 'img/mcdonalds.jpg', text: `` },

  /* ── Videos and podcasts ── */
  { place: 'seoul', kind: 'video', title: 'First of 7 Documentaries I directed, edited, and produced in Seoul, Korea', youtube: 'j0gAhPhf1Ow', text: `` },
  { place: 'boston', kind: 'video', bev: true, title: 'The search for the best beer in Boston', youtube: 'Iuan_IhchBo', text: `` },
  { place: 'waco', kind: 'video', bev: true, title: 'Pabst Blue Ribbon is the Dr. Pepper of Beers', youtube: 'BK0cmkokFTE', text: `` },
  { place: 'toronto', kind: 'video', bev: true, title: 'Should We Bring Back Orbitz? (Or its key ingredient)', youtube: 'isQdXM4E840', text: `` },
  { place: 'prague', kind: 'video', bev: true, short: true, title: '2 liter beer be like #beer #czech #czechrepublic #liter #brew #brewing #ipa #lager #bottling', youtube: '2xW0qFGBwVY', text: `` },
  { place: 'munich', kind: 'video', bev: true, short: true, title: 'Why is Oktoberfest beer in the US different than Germany? #beverage #germany #oktoberfest #beer', youtube: 'e9ron4TZf1A', text: `` },
  { place: 'london', kind: 'video', bev: true, short: true, title: 'Why does British Yerba Mate suck? #argentina #yerbamate #beverage', youtube: 'pZOdNCaG36M', text: `` },
  { place: 'london', kind: 'video', bev: true, short: true, title: 'New CBD and THC beverages rock the UK and US markets', youtube: '0WzcDk_ZUO0', text: `` },

  { place: 'boston', kind: 'video', title: 'Teaching my Brother how AI really Works', youtube: 'B5gCbu93z0U', text: `` },
  { place: 'boston', kind: 'video', title: 'The Bizarre Story of the Building of the Boston Public Library', youtube: 'sLEk-cRzlgw', text: `` },

  /* ── More videos, then Point Nemo: no natural place ── */
  { place: 'boston', kind: 'video', bev: true, title: "Video on Why Coffee Forms Stable Foams but Tea can't", youtube: 'VY5qz314l24', text: `` },
  { place: 'boston', kind: 'video', bev: true, title: 'Video about the History of Women in the Brewing Industry', youtube: 'rW2BsycJbr8', text: `` },
  { place: 'boston', kind: 'video', bev: true, title: 'The Secret Better Instant Coffee', youtube: 'bfK0x_-I80A', text: `` },
  { place: 'berlin', kind: 'video', title: "why it's so hard to build a following online -  Video", youtube: 'tNe_HsAq_as', text: `` },
  { place: 'nemo', kind: 'marketing', also: 'video', bev: true, title: 'Beverages and Bottling short form video channel', link: 'https://youtube.com/@beveragesandbottling', img: 'img/channel.jpg', text: `` },
  { place: 'nemo', kind: 'marketing', also: 'video', bev: true, title: 'Beverages and Bottling on Instagram', link: 'https://www.instagram.com/beveragesandbottling/', img: 'img/channel.jpg', text: `` },
  ...[
    ['UB_XOYqm8Ao', '#recap2024 #soda #coffee #tea #beer #wine #beverage #bottling'],
    ['f7ziK4Ha_4Y', 'How Canning works: part 1 #sodafacts #beverage #beer #bottling #canning #preservation #soda #trivia', 'breese'],
    ['b-V1fiehZgU', 'How canning works: Part 2 #beverage #beer #trivia #sodafacts #soda #canning #preservingfood', 'breese'],
    ['xTaFz2qza60', 'Bottling day is the best day #beverage #beer #ipa #brewery', 'stlouis'],
    ['ttYK64xQ1O8', "Do you know the top 5 best-selling sodas? Let's find out #trivia #quiz #soda #beverage"],
    ['WcY30DNm8os', 'Other People VS Me Working On My Thesis #thesis #beverage #bottling #beer'],
    ['eBe0kG-BxNs', 'Does it taste like Oreo, Coke, or Battery Acid?'],
    ['6nWs-dngoPA', 'Bottling day for my IPA #beer #beverage #homebrew #homebrewing #beer #ipa #craftbeer', 'stlouis'],
    ['fsf8LFukkL8', 'What category of beverage is Celcius? #beverages #celsius #bottling #soda #beverage #drink #drinks'],
    ['gVO_yxgaKJg', "Sprite's new packaging is looking sustainable and crisp", 'boston'],
  ].map(([youtube, title, place = 'nemo']) => ({ place, kind: 'video', bev: true, short: true, title, youtube, text: `` })),

  /* ── Jobs (text from LinkedIn) ── */
  { place: 'boston', kind: 'job', bev: true, title: 'Data and Analytics Team Lead', org: 'Hendler Family Brewing Co.', img: 'img/logo-hendler.jpg', when: 'Sep 2026 - Present',
    text: `I lead a team with one other full time staff and nine external independent contractors. I've successfully coordinated the implementation of 42 IT and Data projects across the organization including creating new processes for the collection of all organizational quality data, creating data dashboards, coordinating a new CRM implementation, coordinating a new asset management system for the marketing team, opening a reporting channel for quality issues, coordinating the creation of a new intranet site, designing and implementing a data-backed forecasting method, and hosting 7 internal AI trainings for key stakeholders across Operations, Production, IT, HR, Accounting, and the C-Suite.` },
  { place: 'boston', kind: 'job', bev: true, title: 'Internal Systems Engineer', org: 'Hendler Family Brewing Co.', img: 'img/logo-hendler.jpg', when: 'Jan 2026 - Present',
    text: `I’m designing and operating internal tools across Hendler Family Brewing Company (owners of Jack’s Abby, Wormtown, Night Shift, and more), bringing cutting-edge technology to one of the largest breweries in the United States. I’m making operational, financial, and marketing data more useful by building dashboards and automations that tie actions to results by working closely with founders and teams across brewing, sales, hospitality, finance, and operations to continuously improve how the business runs.` },
  { place: 'boston', kind: 'job', also: 'consulting', title: 'Operations and Growth Consultant', img: 'img/linkedin.jpg', link: links.linkedin, org: 'Independent Consulting', when: 'Sep 2022 - Present',
    text: `I perform operations and growth consulting for small businesses across 3 continents. Below are some selected projects and results:

- For a top-9-allergen-free frozen dessert company, I diagnosed profitability challenges, navigating stakeholder buy-in hurdles by iterating profitability strategies. This ultimately uncovered cost and efficiency opportunities, boosting throughput 180% (Lucky Day Frozen Desserts, 2025).
- Advised start-up functional beverage company on co-manufacture strategy, provided resources, and recommended co-packers for when their volume grows significantly (under NDA, 2025).
- Translated complex technical topics into clear digital strategy through new SEO, advertising, and direct-to-consumer and social media strategy driving a 1,900%+ increase in web traffic for biotech client (DNA Polymerase Technology, 2025).
- Created SEO, social media, and merchandising strategy and designs, leading to 200+ conference participants for a national security conference (Model NATO Germany, 2024).
- Built social media strategy and style guide for textile manufacturer in India (Abhihaara Textiles, 2023).
- Constructed gap analysis to develop use cases of Metaverse technology in Taiwan. Presented to groups of students, educators, and politicians on use cases of VR in the education sector in Taiwan (Taiwan Board of Education and Meta Partnership, 2022).` },
  { place: 'breese', kind: 'job', bev: true, title: 'Operations and Marketing Rotational Program', org: 'Excel Bottling & Brewing Company', img: 'img/logo-excel.jpg', when: 'Apr 2024 - Sep 2024',
    text: `I interned at Excel Bottling to develop a preventative maintenance program, do marketing, and learn about the beverage industry. Excel is a mid-sized, family-owned beverage company specializing in pure cane sugar sodas such as Ski and Frostie, beers, and teas, as well as co-packing for other brands. By the end of the internship, I had learned their ERP, worked on the line and in the brewery, made billboards and videos, and did sampling events.

In my time there, I designed advertisements including billboards, Instagram posts, and a full-page advertisement in a local magazine, with an estimated 500,000 impressions. I also hosted soda and beer sampling booths, creating over 500 in-person beverage first-time impressions. I was also tasked with implementing Spare Parts Tracking, which I estimate could decrease downtime by 20%. I also worked in the brewery and lab, installing new quality control systems and doing product and packaging development.` },
  { place: 'sanfrancisco', kind: 'job', title: 'AI Research Assistant', org: 'Minerva University', img: 'img/logo-minerva.jpg', when: 'Jun 2024 - Aug 2024 · Remote',
    text: `I worked part-time as an intern under Dr. Aaron Lawry, researching psychological perceptions of Artificial Intelligence in marketing, focusing on luxury fashion products. This involved data analysis and cleaning, reading AI research, and learning to do analytical, quantitative marketing research.` },
  { place: 'missouri', kind: 'job', title: 'Logistics Coordinator', org: 'JCC Camp Sabra', img: 'img/logo-sabra.jpg', when: 'May 2023 - Sep 2023',
    text: `I was on a team of 5 that led groups of up to 40 campers through camping, backpacking, hiking, and team-building activities. The goal of this program is to create development in the campers of their self-awareness, interpersonal skills, and camping abilities. This required extensive planning, communication, and leadership skills. I also coordinated, budgeted, and scheduled two 20-day-long 45-camper trips, with 3 vehicles and $6,000. I led groups of up to 30 campers at a time, helping with conflict resolution and activity planning, and being responsible for emotional growth and safety of campers. I also handled 2 emergency situations, calling 911, administering emergency first aid, communicating with parents and camp staff, and keeping other campers out of the way.` },
  { place: 'missouri', kind: 'job', title: 'Director of International Culture', org: 'JCC Camp Sabra', img: 'img/logo-sabra.jpg', when: 'May 2022 - Apr 2023',
    text: `I worked at a Summer Camp, planning and executing activities about international culture such as cooking Lithuanian food, doing Moroccan art, and learning Turkish dances. I also managed a team of 4 staff and anywhere from 20-300 campers at a time.` },
  { place: 'missouri', kind: 'job', title: 'Camp Counselor', org: 'JCC Camp Sabra', img: 'img/logo-sabra.jpg', when: 'Jun 2021 - Apr 2022',
    text: `I worked as a summer camp counselor, working with groups of 10-20 campers and leading activities.` },
  { place: 'carlyle', kind: 'job', title: 'Chemistry Merit Badge Counselor', org: 'Camp Joy', img: 'img/logo-campjoy.jpg', when: 'Jun 2019 - Jul 2019',
    text: `I worked as a merit badge counselor, leading a total of 80 campers through activities I planned and led about chemistry and nuclear science. At the end of the summer, I was awarded Best New Staff Member by Camp Administration.` },
];
