import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { crearAlmacenSesion } from './sesion';
import type { SesionResponse } from './tipos';

const ahora = Date.parse('2026-11-23T12:00:00Z');
const respuesta = (): SesionResponse => ({
  token: 'token-sintetico',
  expiraEn: '2026-11-23T12:05:00Z',
  rolActivo: 'SUJETO',
  permisos: ['PRACTICA_REALIZAR'],
});
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(ahora);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('almacén de sesión en memoria', () => {
  it('empieza sin sesión y no crea vigencia por defecto', () => {
    const almacen = crearAlmacenSesion();
    expect(almacen.obtener()).toBeNull();
    expect(almacen.comprobarVigencia()).toBe(false);
  });

  it('conserva una instantánea estable, inmutable y sin propiedades ajenas', () => {
    const almacen = crearAlmacenSesion();
    const permisos = ['PRACTICA_REALIZAR'];
    almacen.guardar({ ...respuesta(), permisos, contrasena: 'no-guardar' } as SesionResponse);
    const instantanea = almacen.obtener();
    permisos.push('OTRO_PERMISO_FICTICIO');
    expect(almacen.obtener()).toBe(instantanea);
    expect(instantanea?.permisos).toEqual(['PRACTICA_REALIZAR']);
    expect(Object.isFrozen(instantanea)).toBe(true);
    expect(Object.isFrozen(instantanea?.permisos)).toBe(true);
    expect(instantanea).not.toHaveProperty('contrasena');
  });

  it('vence exactamente en la fecha del servidor y no renueva el plazo al consultar', () => {
    const almacen = crearAlmacenSesion();
    almacen.guardar(respuesta());
    expect(almacen.comprobarVigencia(ahora + 299_999)).toBe(true);
    expect(almacen.comprobarVigencia(ahora + 300_000)).toBe(false);
    expect(almacen.obtener()).toBeNull();
  });

  it('notifica guardado, expiración y limpieza, y permite cancelar la suscripción', () => {
    const almacen = crearAlmacenSesion();
    const oyente = vi.fn();
    const cancelar = almacen.suscribir(oyente);
    almacen.guardar(respuesta());
    almacen.comprobarVigencia(ahora + 300_000);
    almacen.limpiar();
    expect(oyente).toHaveBeenCalledTimes(2);
    cancelar();
    almacen.guardar(respuesta());
    expect(oyente).toHaveBeenCalledTimes(2);
    almacen.limpiar();
    expect(almacen.obtener()).toBeNull();
  });

  it.each([
    null,
    {},
    { ...respuesta(), token: '' },
    { ...respuesta(), rolActivo: '' },
    { ...respuesta(), permisos: [7] },
    { ...respuesta(), expiraEn: 'sin-fecha' },
    { ...respuesta(), expiraEn: '2026-11-23T12:05:00' },
    { ...respuesta(), expiraEn: '2026-11-23T12:00:00Z' },
    { ...respuesta(), expiraEn: '2026-11-31T12:05:00Z' },
    { ...respuesta(), expiraEn: '2026-11-23T24:00:00Z' },
  ])('rechaza respuestas incompletas, inválidas o vencidas', (valor) => {
    const almacen = crearAlmacenSesion();
    expect(() => almacen.guardar(valor as SesionResponse)).toThrow(
      'La respuesta de sesión no es válida.',
    );
    expect(almacen.obtener()).toBeNull();
  });

  it('interpreta una fecha con desfase explícito sin cambiar su vencimiento', () => {
    const almacen = crearAlmacenSesion();
    almacen.guardar({ ...respuesta(), expiraEn: '2026-11-23T07:05:00-05:00' });
    expect(almacen.comprobarVigencia(ahora + 299_999)).toBe(true);
    expect(almacen.comprobarVigencia(ahora + 300_000)).toBe(false);
  });

  it('no usa almacenamiento persistente del navegador', () => {
    const prohibido = {
      setItem: vi.fn(() => {
        throw new Error('No persistir');
      }),
      getItem: vi.fn(),
    };
    vi.stubGlobal('localStorage', prohibido);
    vi.stubGlobal('sessionStorage', prohibido);
    const almacen = crearAlmacenSesion();
    almacen.guardar(respuesta());
    almacen.limpiar();
    expect(prohibido.setItem).not.toHaveBeenCalled();
    expect(prohibido.getItem).not.toHaveBeenCalled();
  });
});
