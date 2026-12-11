/**
 * Configuración del cliente. Solo valores PÚBLICOS: la URL del proyecto y la clave publicable
 * (sb_publishable_…), que está pensada para el navegador y solo da los permisos del rol anon
 * (lectura pública limitada por RLS). Nunca claves secretas ni service_role.
 *
 * fuente: 'supabase' en producción. 'local' lee el fixture del repositorio, útil sin conexión
 * (sirviendo la raíz del repositorio; ver README).
 */
export const CONFIG = Object.freeze({
  fuente: 'supabase',
  supabase: Object.freeze({
    url: 'https://pjpzotlljpzmbnauiqtg.supabase.co',
    clavePublicable: 'sb_publishable_okYbnvepBbx4elAOrS9F_Q_PGJxzRTh',
  }),
  datosLocales: new URL('../../tests/fixtures/historico-2026-27.json', import.meta.url).href,
});
