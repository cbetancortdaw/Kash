import './portada.css'
import { mesActual, etiquetaMes } from './mes.js'

export function mostrarPortada(contenedor, { alEntrar, alRegistrar }) {
  const mes = etiquetaMes(mesActual())

  contenedor.innerHTML = `
    <div class="ini">
      <header class="ini-cabecera">
        <div class="ini-cabecera-in">
          <img class="ini-logo" src="/logo-claro.png" alt="Kash" width="1101" height="375" />
          <div class="ini-cabecera-botones">
            <button type="button" class="ini-btn ini-btn-linea" data-accion="entrar">Iniciar sesión</button>
            <button type="button" class="ini-btn ini-btn-claro" data-accion="registro">Crear cuenta</button>
          </div>
        </div>
      </header>

      <main>
        <section class="ini-hero">
          <div class="ini-hero-in">
            <div>
              <h1>Kash sabe cuánto te queda este mes.</h1>
              <p class="ini-lead">
                Anota tus gastos e ingresos, deja programados los cobros que se repiten cada mes
                y recibe un aviso la víspera. Todo en español, sin conectar tu banco.
              </p>
              <div class="ini-hero-botones">
                <button type="button" class="ini-btn ini-btn-claro ini-btn-grande" data-accion="registro">Crear cuenta</button>
                <button type="button" class="ini-btn ini-btn-linea ini-btn-grande" data-accion="entrar">Iniciar sesión</button>
              </div>
            </div>

            <div class="ini-ejemplo" role="img"
              aria-label="Ejemplo ilustrativo del resumen de un mes en Kash: balance de 1.248,60 euros y un aviso de un cobro de 11,99 euros para mañana">
              <div class="ini-ej-cab">
                <span class="ini-ej-mes">${mes}</span>
                <span class="ini-ej-marca">Ejemplo</span>
              </div>

              <div class="ini-ej-aviso">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
                  stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                  <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                </svg>
                <span class="ini-ej-aviso-txt"><strong>Mañana</strong> · Spotify</span>
                <span class="ini-gasto">−11,99 €</span>
              </div>

              <div class="ini-ej-balance">
                <span class="ini-ej-etq">Balance</span>
                <span class="ini-ej-cifra">1.248,60 €</span>
              </div>

              <div class="ini-ej-fila2">
                <div class="ini-ej-mini">
                  <span class="ini-ej-etq">Ingresos</span>
                  <span class="ini-ingreso">1.850,00 €</span>
                </div>
                <div class="ini-ej-mini">
                  <span class="ini-ej-etq">Gastos</span>
                  <span class="ini-gasto">601,40 €</span>
                </div>
              </div>

              <div class="ini-ej-cats">
                <div>
                  <div class="ini-ej-cat-cab">
                    <span>Vivienda <small>63 %</small></span>
                    <span class="ini-gasto">380,00 €</span>
                  </div>
                  <div class="ini-ej-barra"><div style="width: 63%"></div></div>
                </div>
                <div>
                  <div class="ini-ej-cat-cab">
                    <span>Alimentación <small>27 %</small></span>
                    <span class="ini-gasto">162,00 €</span>
                  </div>
                  <div class="ini-ej-barra"><div style="width: 27%"></div></div>
                </div>
                <div>
                  <div class="ini-ej-cat-cab">
                    <span>Suscripciones <small>10 %</small></span>
                    <span class="ini-gasto">59,40 €</span>
                  </div>
                  <div class="ini-ej-barra"><div style="width: 10%"></div></div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section class="ini-seccion" aria-labelledby="t-sirve">
          <h2 id="t-sirve">Para qué sirve</h2>
          <div class="ini-puntos">
            <div class="ini-punto">
              <h3>Todo el mes de un vistazo</h3>
              <p>Ingresos, gastos y balance en una sola pantalla, con el reparto por categorías.</p>
            </div>
            <div class="ini-punto">
              <h3>Cobros que se repiten, sin olvidos</h3>
              <p>Anota una suscripción o un recibo una vez y aparece cada mes. Cuando te lo cobren, lo marcas como completado.</p>
            </div>
            <div class="ini-punto">
              <h3>Un aviso el día antes</h3>
              <p>Te recordamos cada cobro la víspera, dentro de la app y por correo.</p>
            </div>
            <div class="ini-punto">
              <h3>Importes como los escribes</h3>
              <p>Se escriben y se muestran en formato español: 1.234,56 €.</p>
            </div>
          </div>
        </section>

        <section class="ini-seccion" aria-labelledby="t-pasos">
          <h2 id="t-pasos">Cómo funciona</h2>
          <ol class="ini-pasos">
            <li>
              <span class="ini-paso-n" aria-hidden="true">1</span>
              <h3>Crea tu cuenta</h3>
              <p>Regístrate con tu correo electrónico.</p>
            </li>
            <li>
              <span class="ini-paso-n" aria-hidden="true">2</span>
              <h3>Anota tus movimientos</h3>
              <p>Un gasto o un ingreso suelto, o un cobro que se repite cada mes con su fecha de inicio y de fin.</p>
            </li>
            <li>
              <span class="ini-paso-n" aria-hidden="true">3</span>
              <h3>Revisa tu mes</h3>
              <p>El balance cuenta lo que ya se ha cobrado: tú completas cada cobro cuando llega a tu cuenta.</p>
            </li>
          </ol>
        </section>

        <section class="ini-seccion" aria-labelledby="t-datos">
          <div class="ini-datos">
            <h2 id="t-datos">Tus datos, solo para ti</h2>
            <div class="ini-puntos">
              <div class="ini-punto">
                <h3>Solo tú los ves</h3>
                <p>Cada cuenta accede únicamente a sus propios movimientos.</p>
              </div>
              <div class="ini-punto">
                <h3>Sin conectar tu banco</h3>
                <p>Kash no pide acceso a tus cuentas bancarias. Tú decides qué anotas.</p>
              </div>
              <div class="ini-punto">
                <h3>Conexión segura</h3>
                <p>Los datos viajan cifrados y las contraseñas se guardan protegidas.</p>
              </div>
              <div class="ini-punto">
                <h3>Tuyos, siempre</h3>
                <p>Puedes borrar tu cuenta y todos tus datos cuando quieras desde tu perfil.</p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer class="ini-pie">
        <div class="ini-pie-in">
          <img class="ini-logo" src="/logo-claro.png" alt="Kash" width="1101" height="375" />
          <span>© ${new Date().getFullYear()} Kash</span>
          <button type="button" class="ini-enlace" data-accion="arriba">Volver arriba</button>
        </div>
      </footer>
    </div>`

  contenedor
    .querySelectorAll('[data-accion="entrar"]')
    .forEach((b) => b.addEventListener('click', alEntrar))
  contenedor
    .querySelectorAll('[data-accion="registro"]')
    .forEach((b) => b.addEventListener('click', alRegistrar))

  contenedor.querySelector('[data-accion="arriba"]').addEventListener('click', () => {
    const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reducido ? 'auto' : 'smooth' })
  })
}