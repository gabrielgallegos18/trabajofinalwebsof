import { afterEach, describe, expect, it, vi } from 'vitest';
import { servicioAcceso } from './acceso';
import { ApiError } from './http';

afterEach(() => vi.unstubAllGlobals());

describe('servicioAcceso (API real)', () => {
  it('E13 conserva el cuerpo aprobado y permite registro público sin token', async () => {
    const cuenta = { id: 7, correo: 'persona@example.invalid', rol: 'SUJETO', estado: 'ACTIVA' };
    const datos = {
      correo: cuenta.correo,
      contrasena: ' ficticia ',
      nombres: 'Persona',
      apellidos: 'Sintética',
      rol: 'SUJETO',
    };
    const fetchSimulado = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify(cuenta), { status: 201 }));
    vi.stubGlobal('fetch', fetchSimulado);
    await expect(servicioAcceso.registrarCuenta(datos)).resolves.toEqual(cuenta);
    expect(fetchSimulado).toHaveBeenCalledWith('/api/v1/auth/registro', {
      method: 'POST',
      body: JSON.stringify(datos),
      headers: { 'Content-Type': 'application/json' },
    });
  });

  it('E13 transmite el token explícito sin convertirlo en una concesión de rol', async () => {
    const fetchSimulado = vi.fn().mockResolvedValue(new Response('{}', { status: 201 }));
    vi.stubGlobal('fetch', fetchSimulado);
    await servicioAcceso.registrarCuenta(
      {
        correo: 'persona@example.invalid',
        contrasena: 'ficticia',
        nombres: 'Persona',
        apellidos: 'Sintética',
        rol: 'SUJETO',
      },
      'token-sintetico',
    );
    expect(fetchSimulado.mock.calls[0][1].headers.Authorization).toBe('Bearer token-sintetico');
  });

  it('E14 transmite la credencial intacta y devuelve la sesión del servidor', async () => {
    const sesion = {
      token: 'sintetico',
      expiraEn: '2026-12-01T12:00:00Z',
      rolActivo: 'SUJETO',
      permisos: [],
    };
    const datos = { correo: 'persona@example.invalid', contrasena: ' ñ-ficticia ' };
    const fetchSimulado = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify(sesion), { status: 200 }));
    vi.stubGlobal('fetch', fetchSimulado);
    await expect(servicioAcceso.iniciarSesion(datos)).resolves.toEqual(sesion);
    expect(fetchSimulado).toHaveBeenCalledWith('/api/v1/auth/sesion', {
      method: 'POST',
      body: JSON.stringify(datos),
      headers: { 'Content-Type': 'application/json' },
    });
  });

  it('E15 envía Bearer sin cuerpo y admite 204 sin JSON', async () => {
    const fetchSimulado = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchSimulado);
    await expect(servicioAcceso.cerrarSesion('sintetico')).resolves.toBeUndefined();
    expect(fetchSimulado).toHaveBeenCalledWith('/api/v1/auth/sesion', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer sintetico' },
    });
  });

  it.each([401, 403, 409])('conserva el error HTTP %i del backend', async (status) => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ codigo: 'ERROR_SINTETICO', mensaje: 'Ficticio' }), {
          status,
        }),
      ),
    );
    await expect(
      servicioAcceso.iniciarSesion({ correo: 'persona@example.invalid', contrasena: 'ficticia' }),
    ).rejects.toMatchObject({ status, error: { codigo: 'ERROR_SINTETICO' } });
    await expect(
      servicioAcceso.iniciarSesion({ correo: 'persona@example.invalid', contrasena: 'ficticia' }),
    ).rejects.toBeInstanceOf(ApiError);
  });

  it('propaga el fallo de red sin inventar una sesión', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Red no disponible')));
    await expect(
      servicioAcceso.iniciarSesion({ correo: 'persona@example.invalid', contrasena: 'ficticia' }),
    ).rejects.toBeInstanceOf(TypeError);
  });
});
