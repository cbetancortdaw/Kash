import './style.css'
import { supabase } from './supabase.js'
import { montarCategorias } from './categorias.js'
import { montarMovimientos } from './movimientos.js'
import { montarLista } from './lista.js'
import { montarResumen } from './resumen.js'

const app = document.querySelector('#app')
let modo = 'login' // 'login' o 'registro'

function traducirError(error) {
  const msg = (error.message || '').toLowerCase()
  if (msg.includes('invalid login credentials')) return 'Correo o contraseña incorrectos.'
  if (msg.includes('email not confirmed')) return 'Debes confirmar tu correo antes de entrar.'
  if (msg.includes('already registered')) return 'Ya existe una cuenta con ese correo.'
  if (msg.includes('password should be at least')) return 'La contraseña es demasiado corta.'
  if (msg.includes('rate limit')) return 'Demasiados intentos. Espera unos minutos.'
  return 'Ha ocurrido un error. Inténtalo de nuevo.'
}

function mostrarAuth() {
  const esLogin = modo === 'login'

  app.innerHTML = `
    <div class="auth">
      <main class="tarjeta">
        <h1>Kash</h1>
        <p class="sub">${esLogin ? 'Inicia sesión' : 'Crea tu cuenta'}</p>
        <form id="form-auth">
          <label>Correo electrónico
            <input type="email" id="email" autocomplete="email" required />
          </label>
          <label>Contraseña
            <input type="password" id="password" minlength="8"
              autocomplete="${esLogin ? 'current-password' : 'new-password'}" required />
          </label>
          <p id="mensaje" role="alert"></p>
          <button type="submit">${esLogin ? 'Entrar' : 'Registrarme'}</button>
        </form>
        <button type="button" id="cambiar" class="enlace">
          ${esLogin ? '¿No tienes cuenta? Regístrate' : '¿Ya tienes cuenta? Inicia sesión'}
        </button>
      </main>
    </div>`

  document.querySelector('#cambiar').addEventListener('click', () => {
    modo = esLogin ? 'registro' : 'login'
    mostrarAuth()
  })

  document.querySelector('#form-auth').addEventListener('submit', async (e) => {
    e.preventDefault()
    const email = document.querySelector('#email').value.trim()
    const password = document.querySelector('#password').value
    const mensaje = document.querySelector('#mensaje')
    const boton = e.submitter

    boton.disabled = true
    mensaje.textContent = ''

    const { data, error } = esLogin
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password })

    boton.disabled = false

    if (error) {
      mensaje.textContent = traducirError(error)
      return
    }
    if (!esLogin && !data.session) {
      mensaje.textContent = 'Te hemos enviado un correo para confirmar tu cuenta.'
    }
  })
}

function mostrarApp(user) {
  app.innerHTML = `
    <div class="shell">
      <header class="cabecera">
        <h1>Kash</h1>
        <button type="button" id="salir" class="secundario">Cerrar sesión</button>
      </header>
      <p class="usuario" id="usuario"></p>

      <section id="vista-mes" class="vista">
        <div class="panel" id="resumen"></div>
        <div class="panel" id="lista"></div>
      </section>

      <section id="vista-anadir" class="vista" hidden>
        <div class="panel" id="movimientos"></div>
      </section>

      <section id="vista-categorias" class="vista" hidden>
        <div class="panel" id="categorias"></div>
      </section>

      <nav class="tabs" aria-label="Secciones">
        <button type="button" data-vista="mes" aria-current="page">Mes</button>
        <button type="button" data-vista="anadir">Añadir</button>
        <button type="button" data-vista="categorias">Categorías</button>
      </nav>
    </div>`

  document.querySelector('#usuario').textContent = `Sesión iniciada como ${user.email}`
  document.querySelector('#salir').addEventListener('click', () => supabase.auth.signOut())

  // Pestañas
  const botones = app.querySelectorAll('.tabs button')
  const vistas = app.querySelectorAll('.vista')

  function irA(vista) {
    for (const b of botones) {
      if (b.dataset.vista === vista) b.setAttribute('aria-current', 'page')
      else b.removeAttribute('aria-current')
    }
    for (const v of vistas) v.hidden = v.id !== `vista-${vista}`
    window.scrollTo(0, 0)
  }

  botones.forEach((b) => b.addEventListener('click', () => irA(b.dataset.vista)))

  // Componentes
  let resumen

  const lista = montarLista(document.querySelector('#lista'), {
    alCambiar: () => resumen.recargar(),
  })

  resumen = montarResumen(document.querySelector('#resumen'), {
    alCambiarMes: lista.cambiarMes,
  })

  const movimientos = montarMovimientos(document.querySelector('#movimientos'), {
    alGuardar: () => {
      lista.recargar()
      resumen.recargar()
    },
  })

  montarCategorias(document.querySelector('#categorias'), {
    alCambiar: movimientos.recargarCategorias,
  })
}

// Se ejecuta al cargar la página y cada vez que cambia la sesión
let usuarioId

supabase.auth.onAuthStateChange((_evento, session) => {
  const nuevoId = session ? session.user.id : null
  if (nuevoId === usuarioId) return // no repintar si no ha cambiado el usuario
  usuarioId = nuevoId

  if (session) mostrarApp(session.user)
  else mostrarAuth()
})