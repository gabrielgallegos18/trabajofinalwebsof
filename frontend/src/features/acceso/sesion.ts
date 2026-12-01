import type { SesionResponse } from './tipos';

const fechaConZona = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

function tieneVencimientoValido(expiraEn: string): boolean {
  if (typeof expiraEn !== 'string' || !fechaConZona.test(expiraEn)) return false;
  const calendario = Date.parse(expiraEn.replace(/[+-]\d{2}:\d{2}$/, 'Z'));
  const vencimiento = Date.parse(expiraEn);
  return (
    Number.isFinite(calendario) &&
    new Date(calendario).toISOString().slice(0, 19) === expiraEn.slice(0, 19) &&
    Number.isFinite(vencimiento) &&
    vencimiento > Date.now()
  );
}

function esSesionValida(sesion: SesionResponse): boolean {
  return (
    !!sesion &&
    typeof sesion.token === 'string' &&
    sesion.token.length > 0 &&
    tieneVencimientoValido(sesion.expiraEn) &&
    typeof sesion.rolActivo === 'string' &&
    sesion.rolActivo.length > 0 &&
    Array.isArray(sesion.permisos) &&
    sesion.permisos.every((permiso) => typeof permiso === 'string')
  );
}

/** Memoria de la pestaña: la autorización y revocación reales pertenecen al servidor. */
export function crearAlmacenSesion() {
  let actual: SesionResponse | null = null;
  const oyentes = new Set<() => void>();
  const avisar = () => oyentes.forEach((oyente) => oyente());
  const limpiar = () => {
    if (actual !== null) {
      actual = null;
      avisar();
    }
  };

  return {
    obtener: () => actual,
    guardar: (sesion: SesionResponse) => {
      if (!esSesionValida(sesion)) throw new Error('La respuesta de sesión no es válida.');
      actual = Object.freeze({
        token: sesion.token,
        expiraEn: sesion.expiraEn,
        rolActivo: sesion.rolActivo,
        permisos: Object.freeze([...sesion.permisos]),
      });
      avisar();
    },
    limpiar,
    suscribir: (oyente: () => void) => {
      oyentes.add(oyente);
      return () => {
        oyentes.delete(oyente);
      };
    },
    comprobarVigencia: (ahora = Date.now()) => {
      if (!Number.isFinite(ahora)) throw new Error('La fecha de comprobación no es válida.');
      if (actual === null) return false;
      if (Date.parse(actual.expiraEn) <= ahora) {
        limpiar();
        return false;
      }
      return true;
    },
  };
}

export const almacenSesion = crearAlmacenSesion();
