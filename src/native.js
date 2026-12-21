const FIX = {
  castle: {
    el: ['κάστρο', 'kastro'], ru: ['замок', 'zamok'], uk: ['замок', 'zamok'],
    vi: ['lâu đài', 'lau dai'], fi: ['linna'], pl: ['zamek'], ko: ['성곽', '성'],
  },
  window: {
    el: ['παράθυρο', 'parathyro'], ru: ['окно', 'okno'], uk: ['вікно', 'vikno'],
    vi: ['cửa sổ', 'cua so'], pl: ['okno'], cs: ['okno'],
  },
  strawberry: {
    el: ['φράουλα', 'fraoula'], ru: ['клубника', 'klubnika'], uk: ['полуниця', 'polunytsia'],
    vi: ['dâu tây', 'dau tay'], tr: ['çilek', 'cilek'], pl: ['truskawka'], ro: ['căpșună', 'capsuna'],
    sr: ['јагода', 'jagoda'],
  },
  star: {
    el: ['αστέρι', 'asteri'], ru: ['звезда', 'zvezda'], uk: ['зірка', 'zirka'],
    vi: ['ngôi sao', 'ngoi sao'], pl: ['gwiazda'], cs: ['hvězda', 'hvezda'], tr: ['yıldız', 'yildiz'],
    fi: ['tähti', 'tahti'], ko: ['별자리', '별'], hu: ['csillag'],
  },
  mountain: {
    el: ['βουνό', 'vouno'], ru: ['гора', 'gora'], uk: ['гора', 'hora'],
    vi: ['núi', 'nui'], pl: ['góra', 'gora'], tr: ['dağ', 'dag'], ko: ['산맥', '산'],
  },
  dog: {
    el: ['σκύλος', 'skylos'], ru: ['собака', 'sobaka'], uk: ['собака', 'sobaka'],
    vi: ['chó', 'cho'], tr: ['köpek', 'kopek'], ro: ['câine', 'caine'], ko: ['강아지', '개'],
  },
  orange: {
    el: ['πορτοκάλι', 'portokali'], ru: ['апельсин', 'apelsin'], uk: ['апельсин', 'apelsyn'],
    vi: ['cam'], pl: ['pomarańcza', 'pomarancza'], cs: ['pomeranč', 'pomeranc'],
  },
  shoe: {
    el: ['παπούτσι', 'papoutsi'], ru: ['ботинок', 'botinok'], uk: ['черевик', 'cherevyk'],
    vi: ['giày', 'giay'], fi: ['kenkä', 'kenka'], tr: ['ayakkabı', 'ayakkabi'], hu: ['cipő', 'cipo'],
  },
  bread: {
    el: ['ψωμί', 'psomi'], ru: ['хлеб', 'khleb'], uk: ['хліб', 'khlib'],
    vi: ['bánh mì', 'banh mi'], fi: ['leipä', 'leipa'], tr: ['ekmek'], pl: ['chleb'],
    hu: ['kenyér', 'kenyer'], ro: ['pâine', 'paine'], ko: ['식빵', '빵'],
  },
  lantern: {
    el: ['φανάρι', 'fanari'], ru: ['фонарь', 'fonar'], uk: ['ліхтар', 'likhtar'],
    vi: ['đèn lồng', 'den long'], pl: ['latarnia'], cs: ['lucerna'],
  },
  night: {
    el: ['νύχτα', 'nyhta'], ru: ['ночь', 'noch'], uk: ['ніч', 'nich'],
    vi: ['đêm', 'dem'], fi: ['yö', 'yo'], tr: ['gece'], pl: ['noc'],
  },
  rainbow: {
    el: ['ουράνιο τόξο', 'ouranio toxo'], ru: ['радуга', 'raduga'], uk: ['веселка', 'veselka'],
    vi: ['cầu vồng', 'cau vong'], pl: ['tęcza', 'tecza'], tr: ['gökkuşağı', 'gokkusagi'],
    fi: ['sateenkaari'], hu: ['szivárvány', 'szivarvany'], he: ['קשת בענן', 'קשת'],
  },
  honey: {
    el: ['μέλι', 'meli'], ru: ['мёд', 'мед', 'med'], uk: ['мед', 'med'],
    vi: ['mật ong', 'mat ong'], pl: ['miód', 'miod'], tr: ['bal'], ko: ['벌꿀', '꿀'],
  },
  campfire: {
    el: ['φωτιά', 'fotia'], ru: ['костёр', 'костер', 'koster'], uk: ['багаття', 'vahtra'],
    vi: ['lửa trại', 'lua trai'], tr: ['kamp ateşi', 'kamp atesi'], ar: ['نار المخيم', 'نار'],
    pl: ['ognisko'], fi: ['nuotio'],
  },
  birthday: {
    el: ['γενέθλια', 'genethlia'], ru: ['день рождения', 'den rozhdeniya'], uk: ['день народження', 'den narodzhennia'],
    vi: ['sinh nhật', 'sinh nhat'], tr: ['doğum günü', 'dogum gunu'], fi: ['syntymäpäivä', 'syntymapaiva'],
    hu: ['születésnap', 'szuletesnap'], pl: ['urodziny'],
  },
  harbor: {
    el: ['λιμάνι', 'limani'], ru: ['порт', 'port'], uk: ['порт', 'port'],
    vi: ['cảng', 'cang'], tr: ['liman'], fi: ['satama'], hu: ['kikötő', 'kikoto'],
  },
  reading: {
    el: ['διάβασμα', 'diavasma'], ru: ['чтение', 'chtenie'], uk: ['читання', 'chytannia'],
    vi: ['đọc sách', 'doc sach'], pl: ['czytanie'], cs: ['čtení', 'cteni'], tr: ['okuma'],
  },
  lemonade: {
    el: ['λεμονάδα', 'lemonada'], ru: ['лимонад', 'limonad'], uk: ['лимонад', 'lymonad'],
    vi: ['nước chanh', 'nuoc chanh'], pl: ['lemoniada'], tr: ['limonata'],
  },
};

export function applyNative(words, emoji) {
  for (const item of [...words, ...emoji]) {
    const pack = FIX[item.id];
    if (!pack) continue;
    for (const [locale, answers] of Object.entries(pack)) {
      const previous = item.answers[locale] || [];
      item.answers[locale] = [...new Set([...answers, ...previous])];
    }
  }
}
