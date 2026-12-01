import { ApiError } from '../../services/http';

const mensajes: Readonly<Record<string, string>> = {
  CREDENCIALES_INVALIDAS: 'El correo o la contraseña no son válidos.',
  CUENTA_EXISTENTE: 'Ese correo ya tiene una cuenta. Inicia sesión.',
  ROL_NO_AUTORIZADO: 'No tienes permiso para crear esa cuenta.',
  SOLICITUD_INVALIDA: 'Revisa los datos ingresados.',
  SIN_PERMISO: 'No tienes permiso para realizar esta operación.',
  NO_AUTENTICADO: 'Tu sesión terminó. Vuelve a ingresar.',
};

export function mensajeErrorAcceso(error: unknown): string {
  if (error instanceof ApiError) {
    const mensaje = error.error?.codigo && mensajes[error.error.codigo];
    if (mensaje) return mensaje;
    if (error.status === 403) return mensajes.SIN_PERMISO;
    if (error.status === 401) return mensajes.NO_AUTENTICADO;
    if (error.status === 400) return mensajes.SOLICITUD_INVALIDA;
  }
  return 'El servicio de acceso no está disponible. Inténtalo de nuevo.';
}
