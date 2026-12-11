/**
 * Configuración del cliente. Solo valores PÚBLICOS: nunca claves secretas ni service_role.
 * Prototipo (fase 4): los datos salen del fixture real J1–J15 del repositorio, idéntico a lo cargado en Supabase
 * (verificado en la fase 3). La lectura desde Supabase sustituirá a esta fuente en la implementación definitiva.
 */
export const CONFIG = Object.freeze({
  fuente: 'local',
  datosLocales: new URL('../../tests/fixtures/historico-2026-27.json', import.meta.url).href,
});
