// Genera el bloque SQL con el que Claude registra puntos de jornadas en `mister158` a través del conector de
// Supabase (procedimiento semanal, A20). No contiene lógica de negocio propia: el texto se interpreta con
// analizarPuntosPegados, las penalizaciones las calcula el motor (planificarImportacion) y la escritura la hacen
// las MISMAS funciones que usa el panel (public.publicar_jornada / public.anadir_puntos_historicos), con RLS,
// disparadores, validaciones y auditoría.
//
// El bloque:
//  1. Comprueba como postgres que la base de datos está como el motor supone (temporada activa, plantilla,
//     tramos, histórico intacto, jornadas sin puntos salvo --corregir). Si algo no cuadra, aborta sin cambios.
//  2. Llama a las RPC como `authenticated` con las claims del administrador (aal2): ver el riesgo residual en A20.
//  3. Deja una fila de auditoría `operacion / claude-mcp` en la misma transacción, con la aprobación de Mario.
//  4. Verifica el resultado (puntos guardados, penalizaciones esperadas, bote). Cualquier diferencia revierte todo.
//  5. --modo simular: termina con RAISE EXCEPTION (rollback garantizado) y el informe en el mensaje.
//     --modo aplicar: confirma (fin del bloque) y devuelve el informe con un SELECT.
//
// Uso:
//   node scripts/operar-jornadas.js <puntos.tsv> --admin <uuid> --modo simular|aplicar \
//        [--aprobacion "texto"] [--corregir] [--parcial] > /tmp/operacion.sql
// --parcial (D13): guarda puntos provisionales (guardar_jornada_parcial), sin penalizaciones. Sin --parcial, una
//   jornada parcial se finaliza con publicar_jornada y sus puntos provisionales se sustituyen.
// <puntos.tsv>: mismo formato que Panel → Importar (cabecera Jornada | Adri | Alex …; saldo negativo «0 SN»).
import { readFileSync } from 'node:fs';
import {
  analizarPuntosPegados, planificarImportacion, importarJornadaHistorica, jornadaPendiente, calcularPenalizaciones,
  posicionesDeJornada, eurosACentimos, formatearEuros, guardarJornadaParcial, REGLA_2026_27,
} from '../app/js/dominio/index.js';
import { argumentosPublicarJornada, argumentosPuntosHistoricos, argumentosJornadaParcial } from '../app/js/datos/mapeo.js';

const args = process.argv.slice(2);
const opcion = (nombre) => { const i = args.indexOf(nombre); return i >= 0 ? args[i + 1] : undefined; };
const fichero = args[0];
const admin = opcion('--admin');
const modo = opcion('--modo');
const aprobacion = opcion('--aprobacion') ?? '';
const corregir = args.includes('--corregir');
const parcial = args.includes('--parcial');
if (!fichero || fichero.startsWith('--')) throw new Error('Indica el fichero TSV con los puntos');
if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(admin ?? '')) throw new Error('--admin <uuid> obligatorio');
if (!['simular', 'aplicar'].includes(modo)) throw new Error('--modo simular|aplicar obligatorio');
if (modo === 'aplicar' && aprobacion.trim().length < 10) throw new Error('--aprobacion obligatoria en modo aplicar');

const fx = JSON.parse(readFileSync(new URL('../tests/fixtures/historico-2026-27.json', import.meta.url), 'utf8'));
const temporada = fx.temporada.id;
const participantes = fx.participantes;
const plantilla = participantes.map((p) => p.id);
const regla = REGLA_2026_27;
const lit = (v) => `'${String(v).replaceAll("'", "''")}'`;
const jsonLit = (v) => `${lit(JSON.stringify(v))}::jsonb`;

// 1. Interpretar y calcular con el motor (igual que Panel → Importar).
const { jornadas: importadas, errores } = analizarPuntosPegados(readFileSync(fichero, 'utf8'), participantes, fx.temporada.jornadasTotal);
if (errores.length) throw new Error(`Datos no válidos:\n- ${errores.join('\n- ')}`);
if (importadas.length === 0) throw new Error('No hay ninguna jornada completa');
const historicoPorNumero = new Map(fx.jornadas.map((d) => [d.numero, d]));
const estado = Array.from({ length: fx.temporada.jornadasTotal }, (_, i) => {
  const d = historicoPorNumero.get(i + 1);
  return d
    ? importarJornadaHistorica({
      temporadaId: temporada, numero: d.numero,
      penalizaciones: d.penalizaciones.map((p) => ({ participanteId: p.participanteId, importeCent: eurosACentimos(p.importe) })),
    }, plantilla, regla)
    : jornadaPendiente(temporada, i + 1);
});
const plan = parcial
  ? importadas.map(({ numero, puntuaciones }) => {
    try {
      return { numero, accion: 'parcial', jornada: guardarJornadaParcial(estado[numero - 1], puntuaciones, plantilla), discrepancias: [] };
    } catch (e) {
      return { numero, accion: 'error', error: e.message, discrepancias: [] };
    }
  })
  : planificarImportacion(importadas, estado, plantilla, regla);
const fallos = plan.filter((p) => p.accion === 'error' || p.discrepancias.length > 0);
if (fallos.length) {
  throw new Error(`Se detiene: ${fallos.map((p) => (p.accion === 'error' ? `J${p.numero}: ${p.error}`
    : `J${p.numero}: ${p.discrepancias.map((d) => `${d.participanteId} histórico ${d.esperadoCent} / calculado ${d.calculadoCent}`).join('; ')}`)).join(' | ')}`);
}

// 2. Vista previa legible (stderr), para presentar a Mario antes de aplicar.
const nombre = (id) => participantes.find((p) => p.id === id)?.nombre ?? id;
for (const p of plan) {
  const pos = posicionesDeJornada(p.jornada.puntuaciones, plantilla).sort((a, b) => a.posicionDesde - b.posicionDesde || a.participanteId.localeCompare(b.participanteId));
  const pen = new Map(p.jornada.penalizaciones.map((x) => [x.participanteId, x.importeCent]));
  const linea = pos.map((x) => `${x.posicionDesde === x.posicionHasta ? x.posicionDesde : `${x.posicionDesde}-${x.posicionHasta}`}. ${nombre(x.participanteId)} ${x.puntos}${x.saldoNegativo ? ' SN' : ''}${pen.has(x.participanteId) ? ` (${formatearEuros(pen.get(x.participanteId))})` : ''}`);
  process.stderr.write(`J${p.numero} [${p.accion}] ${linea.join(' · ')}\n`);
}

// 3. Bloque SQL.
const numeros = plan.map((p) => p.numero);
const esperadoPen = plan.map((p) => ({ numero: p.numero, pen: Object.fromEntries(p.jornada.penalizaciones.map((x) => [x.participanteId, x.importeCent])) }));
const esperadoPuntos = plan.map((p) => ({ numero: p.numero, pts: p.jornada.puntuaciones.map((x) => ({ id: x.participanteId, puntos: Number(x.puntos), sn: x.saldoNegativo === true })) }));
const llamadas = plan.map((p) => {
  if (p.accion === 'parcial') {
    const a = argumentosJornadaParcial(p.jornada);
    return `perform public.guardar_jornada_parcial(${lit(a.p_temporada)}, ${a.p_numero}::smallint, ${jsonLit(a.p_puntuaciones)});`;
  }
  if (p.accion === 'puntos-historicos') {
    const a = argumentosPuntosHistoricos(p.jornada);
    return `perform public.anadir_puntos_historicos(${lit(a.p_temporada)}, ${a.p_numero}::smallint, ${jsonLit(a.p_puntuaciones)});`;
  }
  const a = argumentosPublicarJornada(p.jornada, calcularPenalizaciones(p.jornada.puntuaciones, plantilla, regla).penalizaciones);
  return `perform public.publicar_jornada(${lit(a.p_temporada)}, ${a.p_numero}::smallint, ${jsonLit(a.p_puntuaciones)}, ${jsonLit(a.p_penalizaciones)}, ${lit(a.p_regla_id)});`;
});
const historicoEsperado = fx.jornadas.map((d) => ({ numero: d.numero, pen: Object.fromEntries(d.penalizaciones.map((p) => [p.participanteId, eurosACentimos(p.importe)])) }));
const marca = {
  canal: 'claude-mcp', modo, jornadas: numeros, corregir, parcial, aprobacion,
  nota: 'Escritura vía conector de Supabase con claims del administrador (A20); misma ruta RPC que el panel.',
};

const sql = `do $op$
declare
  r jsonb := '{}'::jsonb;
  v_dif text;
begin
  -- Comprobaciones previas (postgres). Cualquier sorpresa aborta sin cambios.
  if not exists (select 1 from public.temporadas where id = ${lit(temporada)} and estado = 'activa'
                   and redondeo_multiplo_cent = ${regla.redondeo.multiploCent}) then
    raise exception 'ABORTADO: la temporada ${temporada} no está activa o su redondeo no es el del motor';
  end if;
  if (select array_agg(participante_id order by participante_id) from public.temporada_participantes
       where temporada_id = ${lit(temporada)} and activo) is distinct from ${lit(`{${[...plantilla].sort().join(',')}}`)}::text[]
     or exists (select 1 from public.temporada_participantes where temporada_id = ${lit(temporada)} and not activo) then
    raise exception 'ABORTADO: la plantilla activa no coincide con la del motor';
  end if;
  if (select array_agg(importe_cent order by posicion_desde_cola) from public.tramos_penalizacion where temporada_id = ${lit(temporada)})
     is distinct from array[${regla.tramosCent.join(',')}] then
    raise exception 'ABORTADO: los tramos de la base de datos no coinciden con los del motor';
  end if;
  -- Histórico J1–J15 intacto (61 importes del fixture).
  select string_agg(format('J%s %s', h.numero, d.k), ', ') into v_dif
    from jsonb_to_recordset(${jsonLit(historicoEsperado)}) h(numero int, pen jsonb),
         lateral (select k from jsonb_object_keys(h.pen) k
                   where (select p.importe_cent from public.penalizaciones p where p.temporada_id = ${lit(temporada)}
                            and p.jornada = h.numero and p.participante_id = k) is distinct from (h.pen ->> k)::int) d;
  if v_dif is not null or (select count(*) from public.penalizaciones p join public.jornadas j
                             on j.temporada_id = p.temporada_id and j.numero = p.jornada
                           where p.temporada_id = ${lit(temporada)} and j.origen = 'historico') <> ${fx.jornadas.reduce((a, d) => a + d.penalizaciones.length, 0)} then
    raise exception 'ABORTADO: el histórico de penalizaciones no coincide con el fixture (%)', coalesce(v_dif, 'número de filas');
  end if;
  ${corregir ? '-- --corregir: se permite sustituir puntos ya guardados.' : `if exists (select 1 from public.puntuaciones p where p.temporada_id = ${lit(temporada)} and p.jornada = any(array[${numeros.join(',')}])
               ${parcial ? '' : `and not exists (select 1 from public.jornadas j where j.temporada_id = p.temporada_id and j.numero = p.jornada and j.estado = 'parcial')`}) then
    raise exception 'ABORTADO: alguna de las jornadas ${numeros.map((n) => `J${n}`).join(', ')} ya tiene puntos (usa --corregir solo con aprobación)';
  end if;`}
  ${plan.filter((p) => p.accion !== 'puntos-historicos').map((p) => `if exists (select 1 from public.jornadas where temporada_id = ${lit(temporada)} and numero = ${p.numero} and origen = 'historico') then
    raise exception 'ABORTADO: J${p.numero} es histórica en la base de datos';
  end if;
  ${corregir ? '' : `if exists (select 1 from public.jornadas where temporada_id = ${lit(temporada)} and numero = ${p.numero} and estado = 'publicada') then
    raise exception 'ABORTADO: J${p.numero} ya está publicada';
  end if;`}`).join('\n  ')}
  r := r || jsonb_build_object('bote_antes_cent', (select coalesce(sum(importe_cent), 0) from public.penalizaciones where temporada_id = ${lit(temporada)}));

  -- Escritura por la misma ruta que el panel: RPC como authenticated + claims del administrador con aal2.
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', ${lit(JSON.stringify({ sub: admin, role: 'authenticated', aal: 'aal2' }))}, true);
  if not (select private.es_admin()) then raise exception 'ABORTADO: es_admin() es false'; end if;
  ${llamadas.join('\n  ')}
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);

  -- Marca de auditoría de la operación (misma transacción).
  insert into private.auditoria (tabla, accion, clave, fila_nueva, usuario, rol)
  values ('operacion', 'claude-mcp', ${jsonLit({ jornadas: numeros })}, ${jsonLit(marca)}, ${lit(admin)}::uuid, 'claude-mcp');

  -- Verificación posterior: puntos, estado SN y penalizaciones exactamente como los calculó el motor.
  select string_agg(format('J%s %s', e.numero, x.id), ', ') into v_dif
    from jsonb_to_recordset(${jsonLit(esperadoPuntos)}) e(numero int, pts jsonb),
         lateral jsonb_to_recordset(e.pts) x(id text, puntos numeric, sn boolean)
   where not exists (select 1 from public.puntuaciones p where p.temporada_id = ${lit(temporada)} and p.jornada = e.numero
                       and p.participante_id = x.id and p.puntos = x.puntos and p.saldo_negativo = x.sn);
  if v_dif is not null then raise exception 'REVERTIDO: puntos guardados distintos de los esperados (%)', v_dif; end if;
  select string_agg(format('J%s', e.numero), ', ') into v_dif
    from jsonb_to_recordset(${jsonLit(esperadoPen)}) e(numero int, pen jsonb)
   where (select coalesce(jsonb_object_agg(participante_id, importe_cent), '{}'::jsonb) from public.penalizaciones
           where temporada_id = ${lit(temporada)} and jornada = e.numero) <> e.pen
      or (select count(*) from public.puntuaciones where temporada_id = ${lit(temporada)} and jornada = e.numero) <> ${plantilla.length};
  if v_dif is not null then raise exception 'REVERTIDO: penalizaciones o número de puntuaciones inesperados en %', v_dif; end if;
  select string_agg(format('J%s', numero), ', ') into v_dif from public.jornadas
   where temporada_id = ${lit(temporada)} and numero = any(array[${numeros.join(',')}])
     and estado <> case when numero = any(array[${plan.filter((p) => p.accion === 'parcial').map((p) => p.numero).join(',') || 'null'}]::int[]) then 'parcial' else 'publicada' end;
  if v_dif is not null then raise exception 'REVERTIDO: estado inesperado en %', v_dif; end if;

  r := r || jsonb_build_object(
    'jornadas', ${jsonLit(numeros)},
    'puntuaciones_total', (select count(*) from public.puntuaciones where temporada_id = ${lit(temporada)}),
    'penalizaciones_total', (select count(*) from public.penalizaciones where temporada_id = ${lit(temporada)}),
    'bote_despues_cent', (select sum(importe_cent) from public.penalizaciones where temporada_id = ${lit(temporada)}),
    'publicadas', (select count(*) from public.jornadas where temporada_id = ${lit(temporada)} and estado = 'publicada'),
    'puntos_acumulados', (select jsonb_object_agg(participante_id, s) from (select participante_id, sum(puntos) s from public.puntuaciones where temporada_id = ${lit(temporada)} group by 1) t),
    'auditoria_filas_operacion', (select count(*) from private.auditoria where fecha = now()));
  ${modo === 'simular' ? "raise exception 'SIMULACION_REVERTIDA %', r;" : "raise notice 'APLICADO %', r;"}
end
$op$;
${modo === 'aplicar' ? `select (select count(*) from public.puntuaciones where temporada_id = ${lit(temporada)}) as puntuaciones,
       (select count(*) from public.penalizaciones where temporada_id = ${lit(temporada)}) as penalizaciones,
       (select sum(importe_cent) from public.penalizaciones where temporada_id = ${lit(temporada)}) as bote_cent,
       (select count(*) from public.jornadas where temporada_id = ${lit(temporada)} and estado = 'publicada') as publicadas,
       (select max(id) from private.auditoria where tabla = 'operacion') as ultima_operacion;` : ''}
`;
process.stdout.write(sql);
