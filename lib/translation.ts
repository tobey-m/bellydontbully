import { tr } from './uiText';
import { curatedName } from './catNames';
import type { CardCat, CardLang } from './catCard';
export type Translations = NonNullable<CardCat['translations']>;
export class TranslationError extends Error {
  constructor(public code: string) { super(code); this.name = 'TranslationError'; }
}
export function translationNotice(_error: unknown, lang: CardLang): string {
  return tr(lang,'แสดงข้อความต้นฉบับเมื่อยังไม่มีคำแปล','Showing the original text when a translation is unavailable.');
}
/** Zero-cost localization: preserve stored translations and known names. Never call a provider. */
export async function translateContent(cat: CardCat, languages: Exclude<CardLang, 'th'>[]): Promise<Translations> {
  const enriched: Translations = { ...cat.translations };
  for (const lang of languages) {
    const curated = curatedName(cat.name, lang);
    const name = enriched[lang]?.name?.trim() || (lang === 'en' ? cat.name_en?.trim() : '') || curated?.name;
    if (name) enriched[lang] = { ...curated, ...enriched[lang], name };
  }
  return enriched;
}
