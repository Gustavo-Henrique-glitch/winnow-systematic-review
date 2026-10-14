import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import pt from '../locales/pt.json';
import en from '../locales/en.json';

/**
 * i18n scaffolding (Fase M5.5) — ground laid for a future language
 * switch, not a finished feature. Default and only *actively wired up*
 * language today is pt-BR; `en` is a complete translation ready to go,
 * but most components still render Portuguese string literals directly
 * rather than calling `t()` (see src/locales/README.md for exactly
 * which ones are converted vs. pending). There's no UI control to
 * switch language yet — changing `lng` below is the only way, until
 * someone builds that switcher.
 */
void i18n.use(initReactI18next).init({
  resources: {
    pt: { translation: pt },
    en: { translation: en },
  },
  lng: 'pt',
  fallbackLng: 'pt',
  interpolation: {
    escapeValue: false, // React already escapes — avoid double-escaping.
  },
});

export default i18n;
