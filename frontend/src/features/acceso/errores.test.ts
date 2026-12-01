import { describe, expect, it } from 'vitest';
import { ApiError } from '../../services/http';
import { mensajeErrorAcceso } from './errores';

describe('mensajes de acceso', () => {
  it('presenta el rechazo uniforme sin revelar detalles del servidor', () => {
    const error = new ApiError(401, {
      codigo: 'CREDENCIALES_INVALIDAS',
      mensaje: 'detalle-protegido',
      ruta: '/auth/sesion',
      timestamp: '',
      status: 401,
    });
    expect(mensajeErrorAcceso(error)).toBe('El correo o la contraseña no son válidos.');
    expect(mensajeErrorAcceso(error)).not.toContain('detalle-protegido');
  });
  it('orienta a iniciar sesión si ya existe una cuenta', () => {
    expect(
      mensajeErrorAcceso(
        new ApiError(409, {
          codigo: 'CUENTA_EXISTENTE',
          mensaje: '',
          ruta: '',
          timestamp: '',
          status: 409,
        }),
      ),
    ).toBe('Ese correo ya tiene una cuenta. Inicia sesión.');
  });
  it('presenta acceso denegado sin cambiar permisos', () => {
    expect(mensajeErrorAcceso(new ApiError(403))).toBe(
      'No tienes permiso para realizar esta operación.',
    );
  });
  it('no muestra errores de red ni datos internos crudos', () => {
    expect(mensajeErrorAcceso(new Error('credencial-ficticia-protegida'))).toBe(
      'El servicio de acceso no está disponible. Inténtalo de nuevo.',
    );
  });
});
