import { useEffect, useState, useSyncExternalStore, type SubmitEvent } from 'react';
import { Link } from 'react-router';
import { servicioAcceso } from '../../services/acceso';
import { ApiError } from '../../services/http';
import { mensajeErrorAcceso } from './errores';
import { almacenSesion } from './sesion';
import './acceso.css';

export function AccesoPagina() {
  const sesion = useSyncExternalStore(almacenSesion.suscribir, almacenSesion.obtener, () => null);
  const [registro, setRegistro] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');

  useEffect(() => {
    if (!sesion) return;
    let temporizador: ReturnType<typeof setTimeout>;
    const comprobar = () => {
      clearTimeout(temporizador);
      if (!almacenSesion.comprobarVigencia()) {
        setAviso('Tu sesión venció. Vuelve a ingresar.');
        return;
      }
      const restante = Date.parse(sesion.expiraEn) - Date.now();
      temporizador = setTimeout(comprobar, Math.min(Math.max(0, restante), 2_147_483_647));
    };
    const alMostrar = () => {
      if (document.visibilityState === 'visible') comprobar();
    };
    comprobar();
    window.addEventListener('focus', comprobar);
    document.addEventListener('visibilitychange', alMostrar);
    return () => {
      clearTimeout(temporizador);
      window.removeEventListener('focus', comprobar);
      document.removeEventListener('visibilitychange', alMostrar);
    };
  }, [sesion]);

  function cambiarModo(valor: boolean) {
    setRegistro(valor);
    setError('');
    setAviso('');
  }

  async function enviar(evento: SubmitEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (ocupado) return;
    const formulario = evento.currentTarget;
    const datos = new FormData(formulario);
    const correo = String(datos.get('correo') ?? '');
    const contrasena = String(datos.get('contrasena') ?? '');
    setOcupado(true);
    setError('');
    setAviso('');
    try {
      if (registro) {
        await servicioAcceso.registrarCuenta({
          correo,
          contrasena,
          nombres: String(datos.get('nombres') ?? ''),
          apellidos: String(datos.get('apellidos') ?? ''),
          rol: 'SUJETO',
        });
        setRegistro(false);
        setAviso('Cuenta creada. Ya puedes iniciar sesión.');
      } else {
        almacenSesion.guardar(await servicioAcceso.iniciarSesion({ correo, contrasena }));
      }
    } catch (fallo) {
      setError(mensajeErrorAcceso(fallo));
    } finally {
      const campo = formulario.elements.namedItem('contrasena');
      if (campo instanceof HTMLInputElement) campo.value = '';
      setOcupado(false);
    }
  }

  async function cerrar() {
    if (!sesion || ocupado) return;
    setOcupado(true);
    setError('');
    try {
      await servicioAcceso.cerrarSesion(sesion.token);
      almacenSesion.limpiar();
      setAviso('Cerraste la sesión.');
    } catch (fallo) {
      if (fallo instanceof ApiError && fallo.status === 401) {
        almacenSesion.limpiar();
        setAviso('Tu sesión terminó. Vuelve a ingresar.');
      } else setError(mensajeErrorAcceso(fallo));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <section className="acceso" aria-labelledby="acceso-titulo" aria-busy={ocupado}>
      <header className="acceso-cabecera">
        <p>Sistema Integrado de Evaluaciones</p>
        <h1 id="acceso-titulo">Acceso al sistema</h1>
      </header>
      <div className="acceso-contenido">
        {error && (
          <p className="acceso-error" role="alert">
            {error}
          </p>
        )}
        {aviso && (
          <p className="acceso-aviso" role="status">
            {aviso}
          </p>
        )}
        {sesion ? (
          <>
            <h2>Sesión activa</h2>
            <p>
              Rol activo: <strong>{sesion.rolActivo}</strong>
            </p>
            <p>Vence: {new Date(sesion.expiraEn).toLocaleString('es-NI')}</p>
            <Link to="/">Ir al catálogo</Link>
            <button className="acceso-principal" type="button" disabled={ocupado} onClick={cerrar}>
              {ocupado ? 'Cerrando…' : 'Cerrar sesión'}
            </button>
          </>
        ) : (
          <>
            <nav className="acceso-modos" aria-label="Opciones de acceso">
              <button
                type="button"
                aria-pressed={!registro}
                disabled={ocupado}
                onClick={() => cambiarModo(false)}
              >
                Iniciar sesión
              </button>
              <button
                type="button"
                aria-pressed={registro}
                disabled={ocupado}
                onClick={() => cambiarModo(true)}
              >
                Crear cuenta
              </button>
            </nav>
            <h2>{registro ? 'Crea tu cuenta' : 'Ingresa a tu cuenta'}</h2>
            <form key={String(registro)} onSubmit={enviar}>
              <fieldset disabled={ocupado}>
                <legend className="visually-hidden">Datos de acceso</legend>
                {registro && (
                  <>
                    <label htmlFor="acceso-nombres">
                      Nombres
                      <input
                        id="acceso-nombres"
                        name="nombres"
                        autoComplete="given-name"
                        required
                      />
                    </label>
                    <label htmlFor="acceso-apellidos">
                      Apellidos
                      <input
                        id="acceso-apellidos"
                        name="apellidos"
                        autoComplete="family-name"
                        required
                      />
                    </label>
                  </>
                )}
                <label htmlFor="acceso-correo">
                  Correo electrónico
                  <input
                    id="acceso-correo"
                    name="correo"
                    type="email"
                    autoComplete="username"
                    required
                  />
                </label>
                <label htmlFor="acceso-contrasena">
                  Contraseña
                  <input
                    id="acceso-contrasena"
                    name="contrasena"
                    type="password"
                    autoComplete={registro ? 'new-password' : 'current-password'}
                    required
                  />
                </label>
                <button className="acceso-principal" type="submit">
                  {ocupado ? 'Procesando…' : registro ? 'Crear cuenta' : 'Ingresar'}
                </button>
              </fieldset>
            </form>
          </>
        )}
      </div>
    </section>
  );
}
