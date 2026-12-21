export interface Language {
  /** ISO 639-1 code used in locale files and translation APIs. */
  code: string;
  /** Name of the language written in that language. */
  nativeName: string;
  /** English name, used for search in the language picker. */
  englishName: string;
  /** ISO 639-3 codes that franc-min can return for this language. */
  franc: string[];
}

/**
 * The 50 most spoken languages in the world. `en` is the source catalog for
 * translations; every other language carries a generated locale file in
 * ./locales with the same keys.
 */
export const LANGUAGES: Language[] = [
  { code: 'en', nativeName: 'English', englishName: 'English', franc: ['eng'] },
  { code: 'zh', nativeName: '中文', englishName: 'Chinese (Mandarin)', franc: ['cmn'] },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi', franc: ['hin'] },
  { code: 'es', nativeName: 'Español', englishName: 'Spanish', franc: ['spa'] },
  { code: 'fr', nativeName: 'Français', englishName: 'French', franc: ['fra'] },
  { code: 'ar', nativeName: 'العربية', englishName: 'Arabic', franc: ['arb', 'ara'] },
  { code: 'bn', nativeName: 'বাংলা', englishName: 'Bengali', franc: ['ben'] },
  { code: 'ru', nativeName: 'Русский', englishName: 'Russian', franc: ['rus'] },
  { code: 'pt', nativeName: 'Português', englishName: 'Portuguese', franc: ['por'] },
  { code: 'ur', nativeName: 'اردو', englishName: 'Urdu', franc: ['urd'] },
  { code: 'id', nativeName: 'Bahasa Indonesia', englishName: 'Indonesian', franc: ['ind'] },
  { code: 'de', nativeName: 'Deutsch', englishName: 'German', franc: ['deu', 'ger'] },
  { code: 'ja', nativeName: '日本語', englishName: 'Japanese', franc: ['jpn'] },
  { code: 'sw', nativeName: 'Kiswahili', englishName: 'Swahili', franc: ['swh', 'swa'] },
  { code: 'mr', nativeName: 'मराठी', englishName: 'Marathi', franc: ['mar'] },
  { code: 'te', nativeName: 'తెలుగు', englishName: 'Telugu', franc: ['tel'] },
  { code: 'tr', nativeName: 'Türkçe', englishName: 'Turkish', franc: ['tur'] },
  { code: 'ta', nativeName: 'தமிழ்', englishName: 'Tamil', franc: ['tam'] },
  { code: 'vi', nativeName: 'Tiếng Việt', englishName: 'Vietnamese', franc: ['vie'] },
  { code: 'tl', nativeName: 'Filipino', englishName: 'Filipino (Tagalog)', franc: ['tgl'] },
  { code: 'ko', nativeName: '한국어', englishName: 'Korean', franc: ['kor'] },
  { code: 'fa', nativeName: 'فارسی', englishName: 'Persian', franc: ['pes', 'fas'] },
  { code: 'ha', nativeName: 'Hausa', englishName: 'Hausa', franc: ['hau'] },
  { code: 'ms', nativeName: 'Bahasa Melayu', englishName: 'Malay', franc: ['zsm', 'msa'] },
  { code: 'jv', nativeName: 'Basa Jawa', englishName: 'Javanese', franc: ['jav'] },
  { code: 'it', nativeName: 'Italiano', englishName: 'Italian', franc: ['ita'] },
  { code: 'th', nativeName: 'ไทย', englishName: 'Thai', franc: ['tha'] },
  { code: 'gu', nativeName: 'ગુજરાતી', englishName: 'Gujarati', franc: ['guj'] },
  { code: 'kn', nativeName: 'ಕನ್ನಡ', englishName: 'Kannada', franc: ['kan'] },
  { code: 'pl', nativeName: 'Polski', englishName: 'Polish', franc: ['pol'] },
  { code: 'uk', nativeName: 'Українська', englishName: 'Ukrainian', franc: ['ukr'] },
  { code: 'pa', nativeName: 'ਪੰਜਾਬੀ', englishName: 'Punjabi', franc: ['pan'] },
  { code: 'ml', nativeName: 'മലയാളം', englishName: 'Malayalam', franc: ['mal'] },
  { code: 'my', nativeName: 'မြန်မာ', englishName: 'Burmese', franc: ['mya', 'bur'] },
  { code: 'nl', nativeName: 'Nederlands', englishName: 'Dutch', franc: ['nld', 'dut'] },
  { code: 'ro', nativeName: 'Română', englishName: 'Romanian', franc: ['ron', 'rum'] },
  { code: 'el', nativeName: 'Ελληνικά', englishName: 'Greek', franc: ['ell', 'gre'] },
  { code: 'cs', nativeName: 'Čeština', englishName: 'Czech', franc: ['ces', 'cze'] },
  { code: 'sv', nativeName: 'Svenska', englishName: 'Swedish', franc: ['swe'] },
  { code: 'hu', nativeName: 'Magyar', englishName: 'Hungarian', franc: ['hun'] },
  { code: 'he', nativeName: 'עברית', englishName: 'Hebrew', franc: ['heb'] },
  { code: 'da', nativeName: 'Dansk', englishName: 'Danish', franc: ['dan'] },
  { code: 'fi', nativeName: 'Suomi', englishName: 'Finnish', franc: ['fin'] },
  { code: 'no', nativeName: 'Norsk', englishName: 'Norwegian', franc: ['nob', 'nor'] },
  { code: 'sk', nativeName: 'Slovenčina', englishName: 'Slovak', franc: ['slk', 'slo'] },
  { code: 'hr', nativeName: 'Hrvatski', englishName: 'Croatian', franc: ['hrv'] },
  { code: 'sr', nativeName: 'Српски', englishName: 'Serbian', franc: ['srp'] },
  { code: 'bg', nativeName: 'Български', englishName: 'Bulgarian', franc: ['bul'] },
  { code: 'ne', nativeName: 'नेपाली', englishName: 'Nepali', franc: ['npi', 'nep'] },
  { code: 'am', nativeName: 'አማርኛ', englishName: 'Amharic', franc: ['amh'] },
];

export type LanguageCode = string;

export const LANGUAGE_CODES = LANGUAGES.map((language) => language.code);

export function getLanguage(code: string | null | undefined): Language | undefined {
  if (!code) return undefined;
  return LANGUAGES.find((language) => language.code === code);
}

/** Maps a BCP-47 tag such as `pt-BR` or `nb-NO` to a supported language code. */
export function normalizeLanguageTag(tag: string): LanguageCode | null {
  const lower = tag.trim().toLowerCase();
  if (!lower) return null;
  const aliases: Record<string, string> = {
    nb: 'no',
    nn: 'no',
    iw: 'he',
    in: 'id',
    fil: 'tl',
    zh: 'zh',
    cmn: 'zh',
  };
  const base = lower.split(/[-_]/)[0];
  const mapped = aliases[base] ?? base;
  return getLanguage(mapped) ? mapped : null;
}

/** Best supported language for the operating system or browser locale. */
export function detectSystemLanguage(): LanguageCode {
  if (typeof navigator !== 'undefined') {
    const candidates =
      navigator.languages && navigator.languages.length > 0 ? navigator.languages : [navigator.language];
    for (const candidate of candidates) {
      const language = normalizeLanguageTag(candidate);
      if (language) return language;
    }
  }
  return 'en';
}

export function languageName(code: string): string {
  return getLanguage(code)?.nativeName ?? code;
}
