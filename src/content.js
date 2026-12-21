import { applyNative } from './native.js';

function A(entries) {
  const out = {};
  for (const [locale, value] of Object.entries(entries)) {
    out[locale] = (Array.isArray(value) ? value : [value]).filter(Boolean);
  }
  return out;
}

const L = {
  en: 'en', pt: 'pt', es: 'es', fr: 'fr', de: 'de', it: 'it', nl: 'nl', pl: 'pl',
  sv: 'sv', da: 'da', nb: 'nb', fi: 'fi', cs: 'cs', ro: 'ro', hu: 'hu', el: 'el',
  ru: 'ru', uk: 'uk', tr: 'tr', ar: 'ar', he: 'he', hi: 'hi', ja: 'ja', ko: 'ko',
  zh: 'zh', 'zh-Hant': 'zh-Hant', vi: 'vi', th: 'th', id: 'id', ms: 'ms', ca: 'ca',
  hr: 'hr', bg: 'bg', sr: 'sr', sk: 'sk', sl: 'sl', fa: 'fa', bn: 'bn', ur: 'ur',
  tl: 'tl', sw: 'sw', et: 'et', lv: 'lv', lt: 'lt', ga: 'ga', is: 'is', af: 'af',
  sq: 'sq', eu: 'eu', gl: 'gl',
};

function row(values) {
  const locales = Object.keys(L);
  const out = {};
  locales.forEach((locale, index) => {
    const value = values[index];
    if (value) out[locale] = value;
  });
  return A(out);
}

// Order matches L: en pt es fr de it nl pl sv da nb fi cs ro hu el ru uk tr ar he hi ja ko zh zh-Hant vi th id ms ca hr bg sr sk sl fa bn ur tl sw et lv lt ga is af sq eu gl
export const WORDS = [
  { id: 'castle', answers: row(['castle', 'castelo', 'castillo', ['chateau', 'château'], ['burg', 'schloss'], 'castello', 'kasteel', 'zamek', 'slott', 'slot', 'slott', 'linna', 'hrad', 'castel', 'var', 'kastro', 'zamok', 'zamok', 'kale', 'قلعة', 'טירה', 'किला', ['おしろ', '城'], ['성', '성곽'], ['城堡'], ['城堡'], 'lau dai', 'ปราสาท', 'kastil', 'istana', 'castell', 'dvorac', 'замък', 'замак', 'hrad', 'grad', 'قلعه', 'দুর্গ', 'قلعہ', 'kastilyo', 'ngome', 'loss', 'pils', 'pilis', 'caislean', 'kastali', 'kasteel', 'keshjell', 'gaztelu', 'castelo']) },
  { id: 'window', answers: row(['window', 'janela', 'ventana', 'fenetre', 'fenster', 'finestra', 'raam', 'okno', 'fonster', 'vindue', 'vindu', 'ikkuna', 'okno', 'fereastra', 'ablak', 'parathyro', 'okno', 'vikno', 'pencere', 'نافذة', 'חלון', 'खिड़की', ['まど', '窓'], '창문', '窗户', '窗戶', 'cua so', 'หน้าต่าง', 'jendela', 'tingkap', 'finestra', 'prozor', 'прозорец', 'прозор', 'okno', 'okno', 'پنجره', 'জানালা', 'کھڑکی', 'bintana', 'dirisha', 'aken', 'logs', 'langas', 'fuinneog', 'gluggi', 'venster', 'dritare', 'leiho', 'xanela']) },
  { id: 'strawberry', answers: row(['strawberry', 'morango', 'fresa', 'fraise', 'erdbeere', 'fragola', 'aardbei', 'truskawka', 'jordgubbe', 'jordbaer', 'jordbaer', 'mansikka', 'jahoda', 'capsuna', 'eper', 'fraoula', 'klubnika', 'polunytsia', 'cilek', 'فراولة', 'תות', 'स्ट्रॉबेरी', 'いちご', '딸기', '草莓', '草莓', 'dau tay', 'สตรอว์เบอร์รี่', 'stroberi', 'strawberi', 'maduixa', 'jagoda', 'ягода', 'jagoda', 'jahoda', 'jagoda', 'توت فرنگی', 'স্ট্রবেরি', 'اسٹرابیری', 'presa', 'stroberi', 'maasikas', 'zemene', 'braske', 'sugha talun', 'jardarber', 'aarbei', 'luleshtrydhe', 'marrubi', 'amorodo']) },
  { id: 'star', answers: row(['star', 'estrela', 'estrella', 'etoile', ['stern'], 'stella', 'ster', 'gwiazda', 'stjarna', 'stjerne', 'stjerne', 'tahti', 'hvezda', 'stea', 'csillag', 'asteri', 'zvezda', 'zirka', 'yildiz', 'نجمة', 'כוכב', 'तारा', ['ほし', '星'], ['별'], ['星星', '星'], ['星星', '星'], 'ngoi sao', 'ดาว', 'bintang', 'bintang', 'estel', 'zvijezda', 'звезда', 'звезда', 'hviezda', 'zvezda', 'ستاره', 'তারা', 'ستارہ', 'bituin', 'nyota', 'taht', 'zvaigzne', 'zvaigzde', 'realt', 'stjarna', 'ster', 'yll', 'izar', 'estrela']) },
  { id: 'mountain', answers: row([['mountain'], 'montanha', 'montana', 'montagne', 'berg', 'montagna', 'berg', 'gora', 'berg', 'bjerg', 'fjell', 'vuori', 'hora', 'munte', 'hegy', 'vouno', 'gora', 'hora', 'dag', 'جبل', 'הר', 'पहाड़', ['やま', '山'], ['산', '산맥'], ['高山', '山'], ['高山', '山'], 'nui', 'ภูเขา', 'gunung', 'gunung', 'muntanya', 'planina', 'планина', 'планина', 'hora', 'gora', 'کوه', 'পাহাড়', 'پہاڑ', 'bundok', 'mlima', 'magi', 'kalns', 'kalnas', 'sliabh', 'fjall', 'berg', 'male', 'mendi', 'montaña']) },
  { id: 'dog', answers: row([['dog'], ['cao', 'cachorro'], 'perro', 'chien', 'hund', 'cane', 'hond', 'pies', 'hund', 'hund', 'hund', 'koira', 'pes', 'caine', 'kutya', 'skylos', 'sobaka', 'sobaka', 'kopek', 'كلب', 'כלב', 'कुत्ता', ['いぬ', '犬'], ['개', '강아지'], ['小狗', '狗'], ['小狗', '狗'], 'cho', 'สุนัข', 'anjing', 'anjing', 'gos', 'pas', 'куче', 'пас', 'pes', 'pes', 'سگ', 'কুকুর', 'کتا', 'aso', 'mbwa', 'koer', 'suns', 'suo', 'madra', 'hundur', 'hond', 'qen', 'txakur', 'can']) },
  { id: 'orange', answers: row([['orange'], 'laranja', 'naranja', 'orange', 'orange', 'arancia', 'sinaasappel', 'pomarancza', 'apelsin', 'appelsin', 'appelsin', 'appelsiini', 'pomeranc', 'portocala', 'narancs', 'portokali', 'apelsin', 'apelsyn', 'portakal', 'برتقالة', 'תפוז', 'संतरा', 'オレンジ', '오렌지', ['橙子', '橘子'], ['橙子', '柳橙'], 'cam', 'ส้ม', 'jeruk', 'oren', 'taronja', 'naranca', 'портокал', 'поморанџа', 'pomaranc', 'pomaranca', 'پرتقال', 'কমলা', 'مالٹا', 'kahel', 'chungwa', 'apelsin', 'apelsins', 'apelsinas', 'oraiste', 'appelsina', 'lemoen', 'portokall', 'laranja', 'laranxa']) },
  { id: 'shoe', answers: row(['shoe', 'sapato', 'zapato', 'chaussure', 'schuh', 'scarpa', 'schoen', 'but', 'sko', 'sko', 'sko', 'kenka', 'bota', 'pantof', 'cipo', 'papoutsi', 'botinok', 'cherevyk', 'ayakkabi', 'حذاء', 'נעל', 'जूता', ['くつ', '靴'], '신발', ['鞋子', '鞋'], ['鞋子', '鞋'], 'giay', 'รองเท้า', 'sepatu', 'kasut', 'sabata', 'cipela', 'обувка', 'ципела', 'topanka', 'cevelj', 'کفش', 'জুতা', 'جوتا', 'sapatos', 'kiatu', 'king', 'kurpe', 'batas', 'brog', 'skor', 'skoen', 'kepuce', 'zapata', 'zapato']) },
  { id: 'bread', answers: row(['bread', 'pao', 'pan', 'pain', 'brot', 'pane', 'brood', 'chleb', 'brod', 'brod', 'brod', 'leipa', 'chleb', 'paine', 'kenyer', 'psomi', 'khleb', 'khlib', 'ekmek', 'خبز', 'לחם', ['रोटी', 'ब्रेड'], 'パン', '빵', '面包', '麵包', 'banh mi', 'ขนมปัง', 'roti', 'roti', 'pa', 'kruh', 'хляб', 'хлеб', 'chlieb', 'kruh', 'نان', 'রুটি', 'روٹی', 'tinapay', 'mkate', 'leib', 'maize', 'duona', 'aran', 'braud', 'brood', 'buke', 'ogi', 'pan']) },
  { id: 'lantern', answers: row(['lantern', 'lanterna', 'farol', 'lanterne', 'laterne', 'lanterna', 'lantaarn', 'latarnia', 'lykta', 'lygte', 'lykt', 'lyhty', 'lucerna', 'felinar', 'lampa', 'fanari', 'fonar', 'likhtar', 'fener', 'فانوس', 'פנס', 'लालटेन', 'ランタン', '랜턴', '灯笼', '燈籠', 'den long', 'โคมไฟ', 'lentera', 'lantera', 'llanterna', 'fenjer', 'фенер', 'фењер', 'lampa', 'luc', 'فانوس', 'লণ্ঠন', 'لالٹین', 'parol', 'taa', 'latern', 'lukturis', 'zibintas', 'lantern', 'luktur', 'lantern', 'fanar', 'linterna', 'lanterna']) },
];

export const EMOJI = [
  { id: 'night', clue: '🌙⭐', answers: row([['night', 'nighttime'], 'noite', 'noche', 'nuit', 'nacht', 'notte', 'nacht', 'noc', 'natt', 'nat', 'natt', 'yo', 'noc', 'noapte', 'ejjel', 'nyhta', 'noch', 'nich', 'gece', 'ليل', 'לילה', 'रात', ['よる', '夜'], '밤', ['夜晚', '夜'], ['夜晚', '夜'], 'dem', 'กลางคืน', 'malam', 'malam', 'nit', 'noc', 'нощ', 'ноћ', 'noc', 'noc', 'شب', 'রাত', 'رات', 'gabi', 'usiku', 'oo', 'nakts', 'naktis', 'oíche', 'nott', 'nag', 'nate', 'gau', 'noite']) },
  { id: 'rainbow', clue: '🌧️🌈', answers: row([['rainbow'], ['arcoiris', 'arco-iris'], ['arcoiris', 'arcoiris'], ['arcenciel', 'arc-en-ciel'], 'regenbogen', 'arcobaleno', 'regenboog', 'tecza', 'regnbage', 'regnbue', 'regnbue', 'sateenkaari', 'duha', 'curcubeu', 'szivarvany', 'ouranio toxo', 'raduga', 'veselka', 'gokkusagi', 'قوس قزح', 'קשת', 'इंद्रधनुष', ['にじ', '虹'], '무지개', '彩虹', '彩虹', 'cau vong', 'รุ้ง', 'pelangi', 'pelangi', 'arc de sant marti', 'duga', 'дъга', 'дуга', 'duha', 'mavrica', 'رنگین کمان', 'রংধনু', 'قوس قزح', 'bahaghari', 'upinde', 'vikerkaar', 'varaviksne', 'vaivorykste', 'bogha baisti', 'regnbogi', 'reenboog', 'ylber', 'ortzadar', 'arco da vella']) },
  { id: 'honey', clue: '🐝🍯', answers: row(['honey', 'mel', 'miel', 'miel', 'honig', 'miele', 'honing', 'miod', 'honung', 'honning', 'honning', 'hunaja', 'med', 'miere', 'mez', 'meli', 'med', 'med', 'bal', 'عسل', 'דבש', 'शहद', ['はちみつ', '蜂蜜'], '꿀', '蜂蜜', '蜂蜜', 'mat ong', 'น้ำผึ้ง', 'madu', 'madu', 'mel', 'med', 'мед', 'мед', 'med', 'med', 'عسل', 'মধু', 'شہد', 'pulot', 'asali', 'mesi', 'medus', 'medus', 'mil', 'hunang', 'heuning', 'mjalt', 'eztia', 'mel']) },
  { id: 'campfire', clue: '🔥🪵', answers: row([['campfire', 'bonfire'], 'fogueira', ['hoguera', 'fogata'], ['feu de camp', 'feudecamp'], 'lagerfeuer', ['falò', 'falo'], 'kampvuur', 'ognisko', 'lagereld', 'bal', 'bal', 'nuotio', 'ohniste', 'foc de tabara', 'tabor', 'fotia', 'koster', 'vahtra', ['kamp atesi', 'kampatesi'], 'نار', 'מדורה', 'अलाव', ['たきび', '焚き火'], '모닥불', '篝火', '篝火', 'lua trai', 'กองไฟ', 'api unggun', 'api unggun', 'foguera', 'logorska vatra', 'огън', 'логорска ватра', 'ohniste', 'kres', 'آتش', 'আগুন', 'آگ', 'sigâ', 'moto', 'loke', 'ugunskurs', 'lauzas', 'tine', 'bal', 'kampvuur', 'zjarr', 'sua', 'fogueira']) },
  { id: 'birthday', clue: '🎂🕯️', answers: row([['birthday'], ['aniversario'], ['cumpleanos', 'cumpleaños'], 'anniversaire', 'geburtstag', 'compleanno', 'verjaardag', 'urodziny', 'fodelsedag', 'fodselsdag', 'bursdag', 'syntymapaiva', 'narozeniny', 'zi de nastere', 'szuletesnap', 'genethlia', 'den rozhdeniya', 'den narodzhennia', 'dogum gunu', 'عيد ميلاد', 'יום הולדת', 'जन्मदिन', '誕生日', '생일', '生日', '生日', 'sinh nhat', 'วันเกิด', 'ulang tahun', 'hari jadi', 'aniversari', 'rodendan', 'рожден ден', 'рођендан', 'narodeniny', 'rojstni dan', 'تولد', 'জন্মদিন', 'سالگرہ', 'kaarawan', 'siku ya kuzaliwa', 'sunnipaev', 'dzimšanas diena', 'gimtadienis', 'breithla', 'afmaeli', 'verjaarsdag', 'ditëlindje', 'urtebetetze', 'aniversario']) },
  { id: 'harbor', clue: '🚢⚓', answers: row([['harbor', 'harbour', 'port'], 'porto', 'puerto', 'port', 'hafen', 'porto', 'haven', 'port', 'hamn', 'havn', 'havn', 'satama', 'pristav', 'port', 'kikoto', 'limani', 'port', 'port', 'liman', 'ميناء', 'נמל', 'बंदरगाह', ['みなと', '港'], '항구', ['港口', '港'], ['港口', '港'], 'cang', 'ท่าเรือ', 'pelabuhan', 'pelabuhan', 'port', 'luka', 'пристанище', 'лука', 'pristav', 'pristanisce', 'بندر', 'বন্দর', 'بندرگاہ', 'daungan', 'bandari', 'sadam', 'osta', 'uostas', 'calafort', 'hofn', 'hawe', 'port', 'portu', 'porto']) },
  { id: 'reading', clue: '📚👓', answers: row([['reading', 'books'], 'leitura', 'lectura', 'lecture', 'lesen', 'lettura', 'lezen', 'czytanie', 'lasning', 'laesning', 'lesing', 'lukeminen', 'cteni', 'lectura', 'olvasas', 'diavasma', 'chtenie', 'chytannia', 'okuma', 'قراءة', 'קריאה', 'पढ़ना', ['どくしょ', '読書'], '독서', ['阅读', '閱讀'], '閱讀', 'doc sach', 'การอ่าน', 'membaca', 'membaca', 'lectura', 'citanje', 'четене', 'читање', 'citanie', 'branje', 'خواندن', 'পড়া', 'پڑھائی', 'pagbabasa', 'kusoma', 'lugemine', 'lasisana', 'skaitymas', 'leitheoireacht', 'lestur', 'lees', 'lexim', 'irakurketa', 'lectura']) },
  { id: 'lemonade', clue: '🧊🍋', answers: row(['lemonade', 'limonada', 'limonada', 'limonade', 'limonade', 'limonata', 'limonade', 'lemoniada', 'lemonad', 'lemonade', 'lemonade', 'limonadi', 'limonada', 'limonada', 'limonade', 'lemonada', 'limonad', 'lymonad', 'limonata', 'ليموناضة', 'לימונדה', 'नींबू पानी', 'レモネード', '레모네이드', '柠檬水', '檸檬水', 'nuoc chanh', 'น้ำมะนาว', 'limun', 'limonad', 'llimonada', 'limonada', 'лимонада', 'лимунада', 'limonada', 'limonada', 'لیموناد', 'লেমনেড', 'لیمونڈ', 'lemonada', 'limonadi', 'limonaad', 'limonade', 'limonadas', 'líonáid', 'sitrus', 'lemmoen', 'limonade', 'limoia', 'limonada']) },
];

export const SPECTRUM = [
  { id: 'library', at: 22, left: 'silence', right: 'noise', word: 'library' },
  { id: 'soup', at: 81, left: 'cold', right: 'hot', word: 'soup' },
  { id: 'turtle', at: 12, left: 'slow', right: 'fast', word: 'turtle' },
  { id: 'bread', at: 18, left: 'cheap', right: 'expensive', word: 'bread' },
  { id: 'elephant', at: 86, left: 'tiny', right: 'huge', word: 'elephant' },
  { id: 'monday', at: 28, left: 'sad', right: 'happy', word: 'monday' },
  { id: 'stone', at: 90, left: 'soft', right: 'hard', word: 'stone' },
  { id: 'noon', at: 48, left: 'early', right: 'late', word: 'noon' },
];

export const QUIZ = [
  { id: 'times', answer: 1, choices: ['54', '56', '64'], prompt: 'quiz.times' },
  { id: 'hour', answer: 1, choices: ['60', '90', '120'], prompt: 'quiz.hour' },
  { id: 'prime', answer: 2, choices: ['4', '6', '5'], prompt: 'quiz.prime' },
  { id: 'double', answer: 2, choices: ['18', '24', '32'], prompt: 'quiz.double' },
  { id: 'triangle', answer: 0, choices: ['3', '4', '5'], prompt: 'quiz.triangle' },
  { id: 'twice', answer: 1, choices: ['40', '50', '75'], prompt: 'quiz.twice' },
  { id: 'leap', answer: 1, choices: ['365', '366', '364'], prompt: 'quiz.leap' },
  { id: 'order', answer: 1, choices: ['14', '4', '7'], prompt: 'quiz.order' },
];

export const PAIR_IDS = ['sun', 'sea', 'bread', 'river', 'light', 'honey', 'voice', 'oak'];

export const COLOR_IDS = [
  { id: 'red', hex: '#e23d3d' },
  { id: 'blue', hex: '#2f6fed' },
  { id: 'yellow', hex: '#f0b429' },
  { id: 'green', hex: '#1f9d62' },
];

export function textOf(map, locale) {
  if (!map) return '';
  if (typeof map === 'string') return map;
  const list = map[locale] || map.en || [];
  return Array.isArray(list) ? list[0] : list;
}

export function wordById(id) {
  return WORDS.find((item) => item.id === id);
}

export function emojiById(id) {
  return EMOJI.find((item) => item.id === id);
}

export function spectrumById(id) {
  return SPECTRUM.find((item) => item.id === id);
}

applyNative(WORDS, EMOJI);
