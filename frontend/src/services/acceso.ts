import type {
  CuentaResponse,
  InicioSesionRequest,
  RegistroRequest,
  SesionResponse,
} from '../features/acceso/tipos';
import { http } from './http';

/** Cliente real E13-E15; no simula acceso ni modifica roles o plazos. */
export const servicioAcceso = {
  registrarCuenta: (datos: RegistroRequest, token?: string): Promise<CuentaResponse> =>
    http<CuentaResponse>('/auth/registro', {
      method: 'POST',
      body: JSON.stringify(datos),
      ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
    }),
  iniciarSesion: (datos: InicioSesionRequest): Promise<SesionResponse> =>
    http<SesionResponse>('/auth/sesion', {
      method: 'POST',
      body: JSON.stringify(datos),
    }),
  cerrarSesion: (token: string): Promise<void> =>
    http<void>('/auth/sesion', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }),
};
