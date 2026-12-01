import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, useRoutes } from 'react-router';
import { describe, expect, it } from 'vitest';
import { rutasAcceso } from './rutas';

function RutaDePrueba() {
  return useRoutes(rutasAcceso);
}

function renderizarAcceso() {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={['/acceso']}>
      <RutaDePrueba />
    </MemoryRouter>,
  );
}

describe('ruta de acceso', () => {
  it('presenta el formulario de ingreso desde su ruta declarada', () => {
    const pagina = renderizarAcceso();
    expect(pagina).toContain('Acceso al sistema');
    expect(pagina).toContain('Ingresa a tu cuenta');
    expect(pagina).toContain('Crear cuenta');
  });

  it('ofrece campos etiquetados y tipos adecuados para las credenciales', () => {
    const pagina = renderizarAcceso();
    expect(pagina).toContain('for="acceso-correo"');
    expect(pagina).toContain('type="email"');
    expect(pagina).toContain('for="acceso-contrasena"');
    expect(pagina).toContain('type="password"');
    expect(pagina).toContain('name="contrasena"');
  });
});
