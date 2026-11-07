import '@fontsource-variable/inter/wght.css'
import '@fontsource/instrument-serif/400.css'
import './style.css'
import { supabase } from './supabase.js'
import { mostrarPortada } from './portada.js'
import { montarMovimientos } from './movimientos.js'
import { montarLista } from './lista.js'
import { montarResumen } from './resumen.js'
import { montarPerfil } from './perfil.js'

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

function irAPortada() {
  window.scrollTo(0, 0)
  mostrarPortada(app, {
    alEntrar: () => {
      modo = 'login'
      mostrarAuth()
    },
    alRegistrar: () => {
      modo = 'registro'
      mostrarAuth()
    },
  })
}

function mostrarAuth() {
  window.scrollTo(0, 0)
  const esLogin = modo === 'login'

  app.innerHTML = `
    <div class="auth">
      <main class="tarjeta">
        <h1><img src="/logo.png" alt="Kash" width="1101" height="375" /></h1>
        <p class="sub">${esLogin ? 'Inicia sesión' : 'Crea tu cuenta'}</p>
        <form id="form-auth">
          ${esLogin ? '' : `
          <label>Nombre
            <input type="text" id="nombre" maxlength="50" autocomplete="given-name" required />
          </label>
          <label>Apellidos
            <input type="text" id="apellidos" maxlength="80" autocomplete="family-name" required />
          </label>`}
          <label>Correo electrónico
            <input type="email" id="email" autocomplete="email" required />
          </label>
          <label>Contraseña
            <input type="password" id="password" minlength="8"
              autocomplete="${esLogin ? 'current-password' : 'new-password'}" required />
          </label>
          ${esLogin ? '' : '<p class="ayuda">Mínimo 8 caracteres.</p>'}
          <label class="check">
            <input type="checkbox" id="ver-pass" />
            <span>Mostrar contraseña</span>
          </label>
          ${esLogin ? '' : `
          <label class="check">
            <input type="checkbox" id="terminos" required />
            <span>Tengo 14 años o más y acepto el aviso de privacidad y las condiciones de uso.</span>
          </label>`}
          <p id="mensaje" role="alert"></p>
          <button type="submit">${esLogin ? 'Entrar' : 'Crear cuenta'}</button>
        </form>
        <button type="button" id="cambiar" class="enlace">
          ${esLogin ? '¿No tienes cuenta? Regístrate' : '¿Ya tienes cuenta? Inicia sesión'}
        </button>
        <button type="button" id="volver" class="enlace">Volver al inicio</button>
      </main>
    </div>`

  document.querySelector('#volver').addEventListener('click', irAPortada)

  document.querySelector('#cambiar').addEventListener('click', () => {
    modo = esLogin ? 'registro' : 'login'
    mostrarAuth()
  })

  document.querySelector('#ver-pass').addEventListener('change', (e) => {
    document.querySelector('#password').type = e.target.checked ? 'text' : 'password'
  })

  document.querySelector('#form-auth').addEventListener('submit', async (e) => {
    e.preventDefault()
    const email = document.querySelector('#email').value.trim()
    const password = document.querySelector('#password').value
    const mensaje = document.querySelector('#mensaje')
    const boton = e.submitter

    mensaje.textContent = ''

    let nombre = ''
    let apellidos = ''
    if (!esLogin) {
      nombre = document.querySelector('#nombre').value.trim()
      apellidos = document.querySelector('#apellidos').value.trim()
      if (!nombre || !apellidos) {
        mensaje.textContent = 'Escribe tu nombre y tus apellidos.'
        return
      }
    }

    boton.disabled = true

    const { data, error } = esLogin
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { display_name: nombre, last_name: apellidos, accepted_terms: true },
          },
        })

    boton.disabled = false

    if (error) {
      mensaje.textContent = traducirError(error)
      return
    }
    if (!esLogin && data.user?.identities?.length === 0) {
      mensaje.textContent = 'Este correo ya está registrado. Inicia sesión.'
      return
    }
    if (!esLogin && !data.session) {
      mensaje.textContent = 'Te hemos enviado un correo para confirmar tu cuenta.'
    }
  })
}

// Nombre y correo en la barra lateral
function pintarUsuario(nombre, correo) {
  const caja = document.querySelector('#usuario')
  if (!caja) return // la pantalla cambió mientras se cargaba

  const n = document.createElement('strong')
  n.textContent = nombre

  const c = document.createElement('span')
  c.textContent = correo

  caja.replaceChildren(n, c)
}

async function cargarNombre(user) {
  const { data } = await supabase
    .from('profiles')
    .select('display_name, last_name')
    .maybeSingle()

  const completo = data ? [data.display_name, data.last_name].filter(Boolean).join(' ') : ''
  pintarUsuario(completo || 'Tu cuenta', user.email)
}

function mostrarApp(user) {
  window.scrollTo(0, 0)

  app.innerHTML = `
    <div class="shell">
      <aside class="lateral">
        <h1 class="marca"><img src="/logo.png" alt="Kash" width="1101" height="375" /></h1>

        <nav class="tabs" aria-label="Secciones">
          <button type="button" data-vista="mes" aria-current="page">Mes</button>
          <button type="button" data-vista="anadir">Añadir</button>
          <button type="button" data-vista="perfil">Perfil</button>
        </nav>

        <div class="cuenta">
          <p class="usuario" id="usuario"></p>
          <button type="button" id="salir" class="secundario">Cerrar sesión</button>
        </div>
      </aside>

      <main class="contenido">
        <section id="vista-mes" class="vista vista-mes">
          <div class="panel" id="resumen"></div>
          <div class="panel" id="lista"></div>
        </section>

        <section id="vista-anadir" class="vista" hidden>
          <div class="panel panel-form" id="movimientos"></div>
        </section>

        <section id="vista-perfil" class="vista" hidden>
          <div class="panel panel-form" id="perfil"></div>
        </section>
      </main>
    </div>`

  document.querySelector('#usuario').textContent = user.email
  cargarNombre(user)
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

  montarMovimientos(document.querySelector('#movimientos'), {
    alGuardar: () => {
      lista.recargar()
      resumen.recargar()
    },
  })

  montarPerfil(document.querySelector('#perfil'), user, {
    alCambiarNombre: (nombreCompleto) => pintarUsuario(nombreCompleto, user.email),
  })
}

// Se ejecuta al cargar la página y cada vez que cambia la sesión
let usuarioId

supabase.auth.onAuthStateChange((_evento, session) => {
  const nuevoId = session ? session.user.id : null
  if (nuevoId === usuarioId) return // no repintar si no ha cambiado el usuario
  usuarioId = nuevoId

  if (session) mostrarApp(session.user)
  else irAPortada()
})