// The one place the game asks for text. Add a language by importing its three files here.
import en from './lang/en.js';
import enVendor from './lang/en-vendor.js';
import enStories from './lang/en-stories.js';

const LANGUAGES = {
  en: { ...en, vendor: enVendor, stories: enStories },
};

export let STR = LANGUAGES.en;

export function setLanguage(id) {
  STR = LANGUAGES[id] ?? LANGUAGES.en;
}

export const languageIds = () => Object.keys(LANGUAGES);

// Fills {name} style gaps in a line.
export function fill(text, values) {
  return text.replace(/\{(\w+)\}/g, (whole, key) => values[key] ?? whole);
}
