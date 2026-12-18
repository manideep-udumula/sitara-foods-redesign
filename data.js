// Product data taken from sitarafoods.com (Dec 2026). Prices in ₹, incl. taxes.
const U = 'https://sitarafoods.com/wp-content/uploads/';
const T = '~125g';
const CATS = [
  { id: 'veg', name: 'Veg pickles', img: 'images/veg.jpg', blurb: 'Andhra-style vegetarian pickles, made fresh in small batches.' },
  { id: 'nonveg', name: 'Non-veg pickles', img: 'images/nonveg.jpg', blurb: 'Boneless chicken, mutton and prawn pickles, cooked the home way.' },
  { id: 'podis', name: 'Podis & masalas', img: 'images/powders.jpg', blurb: 'Karam podis and pastes for rice, idli and dosa.' },
  { id: 'sweets', name: 'Sweets & snacks', img: 'images/putharekulu.jpg', blurb: 'Traditional Andhra and Telangana sweets and savouries.' },
  { id: 'mixes', name: 'Instant mixes', img: 'images/mixes.jpg', blurb: 'Ready in minutes: dosa, sambar and chutney mixes.' },
  { id: 'combos', name: 'Combos & gifts', img: 'images/gifts.jpg', blurb: 'Value packs and festival gift boxes.' }
];
// sizes: [label, price]
const P = [
  // Veg pickles
  { id: 'avakaya', cat: 'veg', name: 'Andhra Avakaya', sub: 'Cut mango pickle', tags: ['Veg', 'Spicy', 'Contains garlic'], r: 4.89, n: 327, img: 'images/avakaya.jpg', best: true,
    sizes: [[T, 135], ['250g', 274], ['500g', 483], ['1kg', 796]],
    desc: 'Raw mango pieces with mustard, fenugreek, chilli and plenty of garlic. The classic you eat with hot rice, pappu and ghee.',
    ingredients: 'Raw mango pieces, salt, sunflower oil, roasted mustard powder, fenugreek powder, chilli powder, mustard seeds, garlic, turmeric.',
    enjoy: 'Hot rice with pappu and ghee, or with dosa, idli, pesarattu and chapathi.', storage: 'Refrigerate, use a dry spoon', oil: 'Sunflower oil' },
  { id: 'gongura', cat: 'veg', name: 'Gongura Pickle', sub: 'Andhra style', tags: ['Veg', 'Tangy'], r: 4.91, n: 245, img: U + '2022/07/image-Gongura_Pickle-1589808813220-324x324.jpg', sizes: [['250g', 300], ['500g', 509], ['1kg', 822]] },
  { id: 'tomato', cat: 'veg', name: 'Tomato Pickle', sub: 'Andhra style', tags: ['Veg'], r: 4.90, n: 240, img: U + '2022/07/image-Tomato_Ka_Aachaar-1589807458123-324x324.jpg', sizes: [['250g', 300], ['500g', 509], ['1kg', 822]] },
  { id: 'ginger', cat: 'veg', name: 'Allam Ginger Pickle', sub: 'Andhra style', tags: ['Veg'], r: 4.92, n: 263, img: U + '2022/07/02-22-324x324.jpg', sizes: [['250g', 274], ['500g', 483], ['1kg', 796]] },
  { id: 'amla', cat: 'veg', name: 'Usirikaya Amla Pickle', sub: 'Andhra style', tags: ['Veg'], r: 4.88, n: 209, img: U + '2022/07/01-6-324x324.jpg', sizes: [[T, 150], ['250g', 300], ['500g', 509], ['1kg', 822]] },
  { id: 'chintakaya', cat: 'veg', name: 'Chintakaya Thokku', sub: 'Green tamarind pickle', tags: ['Veg', 'Tangy'], r: 4.90, n: 264, img: 'images/chintakaya.jpg', sizes: [['250g', 274], ['500g', 483], ['1kg', 796]] },
  // Non-veg
  { id: 'chicken', cat: 'nonveg', name: 'Boneless Chicken Pickle', sub: 'High spice', tags: ['Non-veg', 'Hot'], r: 4.91, n: 260, img: 'images/chicken.jpg', best: true, sizes: [[T, 255], ['250g', 509], ['500g', 926], ['1kg', 1670]] },
  { id: 'chicken-mild', cat: 'nonveg', name: 'Mild Chicken Pickle', sub: 'Curry type', tags: ['Non-veg', 'Mild'], r: 4.94, n: 296, img: U + '2022/07/01-2-324x324.jpg', sizes: [[T, 255], ['250g', 509], ['500g', 926], ['1kg', 1670]], shelf: '3 months' },
  { id: 'chicken-avakaya', cat: 'nonveg', name: 'Chicken Avakaya Pickle', sub: 'Boneless', tags: ['Non-veg', 'Spicy'], r: 4.93, n: 348, img: U + '2022/07/01-17.jpg', sizes: [[T, 255], ['250g', 509], ['500g', 926], ['1kg', 1670]] },
  { id: 'gongura-chicken', cat: 'nonveg', name: 'Gongura Chicken Pickle', sub: 'Boneless', tags: ['Non-veg', 'Tangy'], r: 4.92, n: 234, img: U + '2022/07/02-1-324x324.jpg', sizes: [[T, 245], ['250g', 483], ['500g', 887], ['1kg', 1605]] },
  { id: 'prawn', cat: 'nonveg', name: 'Prawn Pickle', sub: 'Andhra style', tags: ['Non-veg', 'Spicy'], r: 4.93, n: 302, img: U + '2022/07/03-2-324x324.jpg', sizes: [[T, 355], ['250g', 704], ['500g', 1226], ['1kg', 2231]] },
  { id: 'mutton', cat: 'nonveg', name: 'Boneless Mutton Pickle', sub: 'High spice', tags: ['Non-veg', 'Hot'], r: 4.91, n: 255, img: U + '2022/07/03-1-324x324.jpg', sizes: [[T, 365], ['250g', 731], ['500g', 1252], ['1kg', 2283]] },
  { id: 'chintha-chicken', cat: 'nonveg', name: 'Chintha Iguru Chicken Pickle', sub: 'Boneless', tags: ['Non-veg'], r: 4.91, n: 235, img: U + '2022/07/01-324x324.jpg', sizes: [[T, 265], ['250g', 535], ['500g', 965], ['1kg', 1800]] },
  // Podis
  { id: 'kura-karam', cat: 'podis', name: 'Kura Karam Podi', sub: 'Andhra curry powder', tags: ['Veg'], r: 4.9, n: 210, img: 'images/kurakaram.jpg', best: true, sizes: [[T, 145], ['250g', 292], ['500g', 515], ['1kg', 849]] },
  { id: 'kandi-podi', cat: 'podis', name: 'Kandi Karam Podi', sub: 'Gun powder', tags: ['Veg'], r: 4.91, n: 208, img: U + '2022/07/02-40-324x324.jpg', sizes: [[T, 145], ['250g', 292], ['500g', 515], ['1kg', 849]] },
  { id: 'palli-podi', cat: 'podis', name: 'Palli Karam Podi', sub: 'Groundnut powder', tags: ['Veg'], r: 4.90, n: 209, img: U + '2022/07/03-10-324x324.jpg', sizes: [[T, 146], ['250g', 292], ['500g', 515], ['1kg', 849]] },
  { id: 'munagaku-podi', cat: 'podis', name: 'Munagaku Karam Podi', sub: 'Moringa leaves powder', tags: ['Veg'], r: 4.94, n: 295, img: U + '2022/07/01-27-324x324.jpg', sizes: [[T, 145], ['250g', 292], ['500g', 515], ['1kg', 849]] },
  { id: 'nalla-podi', cat: 'podis', name: 'Nalla Karam Podi', sub: 'Idli karam podi', tags: ['Veg'], r: 4.91, n: 210, img: U + '2022/07/03-7-324x324.jpg', sizes: [[T, 145], ['250g', 292], ['500g', 515], ['1kg', 849]] },
  { id: 'pulihora', cat: 'podis', name: 'Pulihora Paste', sub: 'Puliyogare paste', tags: ['Veg'], r: 4.90, n: 207, img: U + '2022/07/02-8-324x324.jpg', sizes: [[T, 146], ['250g', 292], ['500g', 487], ['1kg', 849]] },
  // Sweets & snacks
  { id: 'putharekulu', cat: 'sweets', name: 'Bellam Putharekulu', sub: 'Jaggery paper sweet', tags: ['Sweet'], r: 4.90, n: 235, img: 'images/putharekulu.jpg', best: true, sizes: [[T, 295], ['250g', 598], ['500g', 1141], ['1kg', 2101]] },
  { id: 'chekkalu', cat: 'sweets', name: 'Chekkalu', sub: 'Spicy rice crackers', tags: ['Savoury'], r: 4.91, n: 207, img: U + '2022/07/02-52-324x324.jpg', sizes: [['250g', 306], ['500g', 543], ['1kg', 960]] },
  { id: 'kara-pusa', cat: 'sweets', name: 'Garlic Kara Pusa', sub: 'Crunchy savoury', tags: ['Savoury'], r: 4.94, n: 234, img: U + '2022/07/Garlic-karapusa-1-324x216.png', sizes: [[T, 185], ['250g', 376], ['500g', 654], ['1kg', 1001]] },
  { id: 'sakinalu', cat: 'sweets', name: 'Telangana Sakinalu', sub: 'Sesame rice rings', tags: ['Savoury'], r: 4.93, n: 207, img: U + '2022/07/01-1-3-324x324.jpg', sizes: [['250g', 348], ['500g', 571], ['1kg', 932]] },
  { id: 'chekodi', cat: 'sweets', name: 'Hand Made Chekodi', sub: 'Rice flour rings', tags: ['Savoury'], r: 4.94, n: 205, img: U + '2022/07/02-53-324x324.jpg', sizes: [['250g', 348], ['500g', 571], ['1kg', 932]] },
  { id: 'laddu', cat: 'sweets', name: 'Tirupati-style Laddu', sub: 'Pure ghee', tags: ['Sweet'], r: 4.94, n: 260, img: U + '2022/07/Tirupathi-Style-Balaji-Laddu.jpg', sizes: [['250g', 460], ['500g', 793], ['1kg', 1419]] },
  { id: 'kajjikayalu', cat: 'sweets', name: 'Kajjikayalu', sub: 'Coconut filling', tags: ['Sweet'], r: 4.92, n: 208, img: U + '2022/07/01-52-324x324.jpg', sizes: [['250g', 333], ['500g', 571], ['1kg', 988]] },
  { id: 'ariselu', cat: 'sweets', name: 'Nuvvula Nethi Ariselu', sub: 'Sesame ghee adhirasam', tags: ['Sweet'], r: 4.95, n: 186, img: U + '2022/12/Nuvvu-Nethi-Ariselu-324x324.jpg', sizes: [['250g', 424], ['500g', 666], ['1kg', 1234]] },
  // Instant mixes
  { id: 'kadapa-dosa', cat: 'mixes', name: 'Kadapa Dosa Karam Mix', sub: 'Ready in minutes', tags: ['Veg'], r: 5.0, n: 19, img: U + '2023/08/Kadapa-Karam-324x177.jpeg', sizes: [[T, 145], ['250g', 293], ['500g', 520], ['1kg', 908]] },
  { id: 'sambar-mix', cat: 'mixes', name: 'Instant Sambar Mix', sub: 'Ready in minutes', tags: ['Veg'], r: 4.86, n: 8, img: U + '2023/08/05-324x324.jpg', sizes: [[T, 145], ['250g', 293], ['500g', 515], ['1kg', 849]] },
  { id: 'palli-chutney', cat: 'mixes', name: 'Instant Palli Chutney Mix', sub: 'Ready in minutes', tags: ['Veg'], r: 4.95, n: 19, img: 'images/mixes.jpg', sizes: [[T, 145], ['250g', 293], ['500g', 520], ['1kg', 908]] },
  { id: 'millet-dosa', cat: 'mixes', name: 'Multi-Millet Dosa Mix', sub: 'New', tags: ['Veg', 'Millet'], r: 0, n: 0, img: U + '2026/02/Multi-Millet-Dosa-Mix-324x324.jpeg', sizes: [['250g', 269], ['500g', 389], ['1kg', 659]] },
  { id: 'ragi-dosa', cat: 'mixes', name: 'Ragi Instant Dosa Mix', sub: 'New', tags: ['Veg', 'Millet'], r: 0, n: 0, img: U + '2026/03/Ragi-Instant-dosa-mix-324x216.png', sizes: [['250g', 269], ['500g', 389], ['1kg', 659]] },
  // Combos
  { id: 'veg-combo', cat: 'combos', name: 'Veg Pickles Combo (4)', sub: 'Mango, Chinthakaya, Red Chilli, Tomato', tags: ['Veg', 'Combo'], r: 5.0, n: 26, img: U + '2022/07/image-Andhra_Veg_Pickles_Combo_Pack_2-1590847400501-324x324.jpg', sizes: [['Pack', 987]] },
  { id: 'nogarlic-combo', cat: 'combos', name: 'No-Garlic Veg Pickles Combo', sub: 'Gongura, Mango, Thokku, Amla', tags: ['Veg', 'No garlic'], r: 5.0, n: 3, img: U + '2022/07/image-Without_Garlic_Veg_Pickels_Combo_Pack-1590847826131-324x324.jpg', sizes: [['Pack', 986]] },
  { id: 'podi-combo', cat: 'combos', name: 'Podis & Masalas Combo', sub: 'Nalla, Kobbari, Palli, Kakarakaya karam', tags: ['Veg', 'Combo'], r: 0, n: 0, img: U + '2022/07/image-Powders_Masalas_Combo_Pack_1-1590847085139-324x324.jpg', sizes: [['Pack', 1026]] },
  { id: 'sankranthi', cat: 'combos', name: 'Sankranthi Panduga Ruchulu', sub: 'Festival combo', tags: ['Gift'], r: 5.0, n: 1, img: U + '2022/08/Panduga-Ruchulu-324x324.jpeg', sizes: [['Box', 1495]] },
  { id: 'diwali-box', cat: 'combos', name: 'Andhra Sweets Gift Pack', sub: 'Putharekulu, Kamarkat, Gavvalu, Kaja', tags: ['Gift'], r: 5.0, n: 5, img: U + '2022/07/image-Sweet__Hot_Combo_Pack_1-1590847010318-324x324.jpg', sizes: [['Box', 1556]] }
];
const REVIEWS = [
  { q: '20 years in the US and I hadn\u2019t had Andhra food this good. My family went through every packet.', who: 'Ram Y.', where: 'Seattle, USA' },
  { q: 'Support helped me through customs. Taste and packing were top-notch. A piece of home.', who: 'Shiva Charan R.', where: 'UK' },
  { q: 'Ordered mutton pickle with low expectations. Arrived in 2 days, and the taste beat them.', who: 'Nawaz A.', where: 'Delhi' },
  { q: 'Chicken and chikudukaya pickles felt truly homemade. Good quantity, nice packing.', who: 'Teju', where: 'Faridabad' }
];
