/** Minuscules et sans accents : « Liboké » devient « liboke ». */
export const normalize = (value: string): string =>
  value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
