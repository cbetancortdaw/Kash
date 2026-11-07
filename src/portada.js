export function mostrarPortada(contenedor, { alEntrar, alRegistrar }) {
  contenedor.innerHTML = `
    <div class="portada">
      <aside class="portada-marca">
        <img class="portada-logo" src="/logo-claro.png" alt="Kash" width="1101" height="375" />
        <p class="portada-nota">Presupuesto personal, hecho en español.</p>
      </aside>

      <div class="portada-cuerpo">
        <header class="portada-barra">
          <button type="button" class="secundario" data-accion="entrar">Iniciar sesión</button>
        </header>

        <main>
          <section class="hero">
            <h1>Anota lo que gastas y ve cuánto te queda.</h1>
            <p class="hero-texto">
              Kash es una app de presupuesto personal hecha en español. Registras tus gastos
              e ingresos y, cada mes, ves tu balance y en qué se va el dinero.
            </p>
            <div class="hero-acciones">
              <button type="button" data-accion="registro">Crear cuenta</button>
              <button type="button" class="secundario" data-accion="entrar">Iniciar sesión</button>
            </div>
          </section>

          <section aria-labelledby="t-sirve">
            <h2 id="t-sirve">Para qué sirve</h2>
            <div class="puntos">
              <div class="punto">
                <h3>Un mes de un vistazo</h3>
                <p>Ingresos, gastos y balance en una sola pantalla, con el reparto por categorías.</p>
              </div>
              <div class="punto">
                <h3>Importes como los escribes</h3>
                <p>Se escriben y se muestran en formato español: 1.234,56 €.</p>
              </div>
              <div class="punto">
                <h3>Rápida de usar</h3>
                <p>Anotar un movimiento son unos segundos, desde el móvil o desde el ordenador.</p>
              </div>
            </div>
          </section>

          <section aria-labelledby="t-pasos">
            <h2 id="t-pasos">Cómo funciona</h2>
            <ol class="pasos">
              <li>
                <span class="paso-n" aria-hidden="true">1</span>
                <h3>Crea tu cuenta</h3>
                <p>Regístrate con tu correo electrónico.</p>
              </li>
              <li>
                <span class="paso-n" aria-hidden="true">2</span>
                <h3>Anota tus movimientos</h3>
                <p>Elige si es un gasto o un ingreso, escribe el importe y la categoría.</p>
              </li>
              <li>
                <span class="paso-n" aria-hidden="true">3</span>
                <h3>Revisa tu mes</h3>
                <p>El resumen te enseña el balance y cuánto va a cada categoría.</p>
              </li>
            </ol>
          </section>

          <section class="portada-privacidad" aria-labelledby="t-datos">
            <h2 id="t-datos">Tus datos, solo para ti</h2>
            <div class="puntos">
              <div class="punto">
                <h3>Solo tú los ves</h3>
                <p>Cada cuenta accede únicamente a sus propios movimientos, y puedes borrarla cuando quieras.</p>
              </div>
              <div class="punto">
                <h3>Sin conectar tu banco</h3>
                <p>Kash no pide acceso a tus cuentas bancarias. Tú decides qué anotas.</p>
              </div>
              <div class="punto">
                <h3>Conexión segura</h3>
                <p>Los datos viajan cifrados y las contraseñas se guardan protegidas.</p>
              </div>
            </div>
          </section>

          <section class="portada-cta" aria-labelledby="t-cta">
            <h2 id="t-cta">Empieza con el mes en curso.</h2>
            <button type="button" data-accion="registro">Crear cuenta</button>
          </section>
        </main>

        <footer class="portada-pie">© ${new Date().getFullYear()} Kash</footer>
      </div>
    </div>`

  contenedor
    .querySelectorAll('[data-accion="entrar"]')
    .forEach((b) => b.addEventListener('click', alEntrar))
  contenedor
    .querySelectorAll('[data-accion="registro"]')
    .forEach((b) => b.addEventListener('click', alRegistrar))
}