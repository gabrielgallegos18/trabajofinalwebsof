/** Contratos de acceso comunes E13-E15 (OpenAPI aprobado). */
export interface InicioSesionRequest {
  correo: string;
  contrasena: string;
}

export interface RegistroRequest extends InicioSesionRequest {
  nombres: string;
  apellidos: string;
  rol: string;
}

export interface CuentaResponse {
  id: number;
  correo: string;
  rol: string;
  estado: string;
}

export interface SesionResponse {
  readonly token: string;
  readonly expiraEn: string;
  readonly rolActivo: string;
  readonly permisos: readonly string[];
}
