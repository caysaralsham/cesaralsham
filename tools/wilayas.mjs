// ولايات الجزائر الـ69 (قانون التقسيم الإقليمي، الجريدة الرسمية 2026)، مجمّعة حسب المنطقة
// تُستعمل في صفحة «مناطق عملنا» وفي البيانات المنظمة areaServed
export const REGIONS = [
  {ar: 'الوسط', fr: 'Centre', list: [
    ['الجزائر', 'Alger'], ['البليدة', 'Blida'], ['بومرداس', 'Boumerdès'], ['تيبازة', 'Tipaza'], ['المدية', 'Médéa'],
    ['البويرة', 'Bouira'], ['تيزي وزو', 'Tizi Ouzou'], ['عين الدفلى', 'Aïn Defla'], ['الشلف', 'Chlef'], ['بجاية', 'Béjaïa'],
    ['قصر البخاري', 'Ksar El Boukhari']]},
  {ar: 'الشرق', fr: 'Est', list: [
    ['قسنطينة', 'Constantine'], ['عنابة', 'Annaba'], ['سطيف', 'Sétif'], ['باتنة', 'Batna'], ['سكيكدة', 'Skikda'],
    ['جيجل', 'Jijel'], ['ميلة', 'Mila'], ['قالمة', 'Guelma'], ['الطارف', 'El Tarf'], ['سوق أهراس', 'Souk Ahras'],
    ['تبسة', 'Tébessa'], ['أم البواقي', 'Oum El Bouaghi'], ['خنشلة', 'Khenchela'], ['برج بوعريريج', 'Bordj Bou Arreridj'],
    ['المسيلة', "M'Sila"], ['بريكة', 'Barika'], ['بئر العاتر', 'Bir El Ater'], ['بوسعادة', 'Bou Saâda']]},
  {ar: 'الغرب', fr: 'Ouest', list: [
    ['وهران', 'Oran'], ['تلمسان', 'Tlemcen'], ['سيدي بلعباس', 'Sidi Bel Abbès'], ['مستغانم', 'Mostaganem'], ['معسكر', 'Mascara'],
    ['غليزان', 'Relizane'], ['عين تموشنت', 'Aïn Témouchent'], ['سعيدة', 'Saïda'], ['تيارت', 'Tiaret'], ['تيسمسيلت', 'Tissemsilt'],
    ['قصر الشلالة', 'Ksar Chellala']]},
  {ar: 'الهضاب العليا والسهوب', fr: 'Hauts Plateaux', list: [
    ['الجلفة', 'Djelfa'], ['الأغواط', 'Laghouat'], ['البيض', 'El Bayadh'], ['النعامة', 'Naâma'], ['آفلو', 'Aflou'],
    ['عين وسارة', 'Aïn Oussera'], ['مسعد', 'Messaad'], ['العريشة', 'El Aricha'], ['الأبيض سيدي الشيخ', 'El Abiodh Sidi Cheikh']]},
  {ar: 'الجنوب', fr: 'Sud', list: [
    ['بسكرة', 'Biskra'], ['الوادي', 'El Oued'], ['ورقلة', 'Ouargla'], ['غرداية', 'Ghardaïa'], ['تقرت', 'Touggourt'],
    ['المغير', "El M'Ghair"], ['المنيعة', 'El Meniaa'], ['أولاد جلال', 'Ouled Djellal'], ['القنطرة', 'El Kantara'],
    ['بشار', 'Béchar'], ['بني عباس', 'Béni Abbès'], ['أدرار', 'Adrar'], ['تيميمون', 'Timimoun'], ['تندوف', 'Tindouf']]},
  {ar: 'الجنوب الكبير', fr: 'Grand Sud', list: [
    ['تمنراست', 'Tamanrasset'], ['عين صالح', 'In Salah'], ['عين قزام', 'In Guezzam'], ['إليزي', 'Illizi'], ['جانت', 'Djanet'],
    ['برج باجي مختار', 'Bordj Badji Mokhtar']]},
];

export const ALL = REGIONS.flatMap(r => r.list);
if (ALL.length !== 69 || new Set(ALL.map(x => x[0])).size !== 69) throw new Error('wilayas: expected 69 unique, got ' + ALL.length);

export const areaServed = lang => [
  ...ALL.map(([ar, fr]) => ({'@type': 'AdministrativeArea', name: lang === 'fr' ? 'Wilaya de ' + fr : 'ولاية ' + ar})),
  {'@type': 'Country', name: lang === 'fr' ? 'Algérie' : 'الجزائر'},
];

export const HOURS = [{'@type': 'OpeningHoursSpecification', dayOfWeek: ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'], opens: '09:00', closes: '17:00'}];
