export type Who = 'gedi' | 'pappan' | 'mc';

export interface Line {
  who: Who;
  text: string;
  /** playback rate: gives the gedi a younger voice and the pappan a deeper one */
  rate: number;
}

/** Thrissur-slang voice lines. Audio clips with the same id live in src/assets/voices. */
export const LINES: Record<string, Line> = {
  g_start: { who: 'gedi', text: 'അയ്യോ! പാപ്പാൻ കണ്ടൂട്ടാ! ഓടിക്കോ ഗഡീ!', rate: 1.1 },
  g_poli: { who: 'gedi', text: 'പൊളിച്ചൂട്ടാ!', rate: 1.1 },
  g_kalakki: { who: 'gedi', text: 'കലക്കീട്ടാ ഗഡീ!', rate: 1.1 },
  g_jaathi: { who: 'gedi', text: 'ഒരു ജാതി ഓട്ടം ഇഷ്ടാ!', rate: 1.1 },
  g_kidu: { who: 'gedi', text: 'സംഭവം കിടുവാട്ടാ!', rate: 1.1 },
  g_thotti: { who: 'gedi', text: 'തോട്ടി കിട്ടീട്ടാ! പിണ്ടം മൊത്തം ഇങ്ങട് പോരട്ടെ!', rate: 1.12 },
  g_kuda: { who: 'gedi', text: 'കുടമാറ്റം തുടങ്ങീട്ടാ!', rate: 1.1 },
  g_netti: { who: 'gedi', text: 'നെറ്റിപ്പട്ടം കിട്ടീട്ടാ! ഇനി ഒരു ജാതി പോക്കാ!', rate: 1.12 },
  g_chenda: { who: 'gedi', text: 'മേളം മുറുകീട്ടാ!', rate: 1.1 },
  g_ayyo: { who: 'gedi', text: 'അയ്യോ!', rate: 1.12 },
  g_amme: { who: 'gedi', text: 'എന്റമ്മോ!', rate: 1.12 },
  g_vadak: { who: 'gedi', text: 'എന്റെ വടക്കുന്നാഥാ!', rate: 1.1 },
  g_caught: { who: 'gedi', text: 'അയ്യോ ചേട്ടാ, തല്ലല്ലേ!', rate: 1.1 },
  g_aana: { who: 'gedi', text: 'മാറി നിക്ക് ആനേ!', rate: 1.1 },
  p_start: { who: 'pappan', text: 'ഡാ! നിക്കടാ അവിടെ! ആനവാല് വെട്ടാൻ വന്നതാണല്ലേ!', rate: 0.9 },
  p_vidilla: { who: 'pappan', text: 'നിന്നെ ഞാൻ വിടില്ലടാ!', rate: 0.88 },
  p_evide: { who: 'pappan', text: 'നീ എവിടം വരെ ഓടും!', rate: 0.88 },
  p_vaal: { who: 'pappan', text: 'എന്റെ ആനേടെ വാലിൽ തൊട്ട് കളിക്കുന്നോടാ!', rate: 0.9 },
  p_caught: { who: 'pappan', text: 'കിട്ടീടാ നിന്നെ! ഇനി ആനപ്പിണ്ടം വാരിക്കോ!', rate: 0.9 },
  p_nikkada: { who: 'pappan', text: 'നിക്കടാ!', rate: 0.88 },
  a_pooram: { who: 'mc', text: 'പൂരം പൊടിപൂരം!', rate: 1 },
  a_record: { who: 'mc', text: 'പുതിയ റെക്കോർഡ്!', rate: 1 },
};
