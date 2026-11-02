import './style.css'
import { supabase } from './supabase.js'
import { montarCategorias } from './categorias.js'
import { montarMovimientos } from './movimientos.js'
import { montarLista } from './lista.js'
import { montarResumen } from './resumen.js'

const app = document.querySelector('#app')
let modo = 'login'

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
    </main>`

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
    <main class="tarjeta">
      <h1>Kash</h1>
      <p>Has iniciado sesión como <strong id="usuario"></strong></p>
      <button type="button" id="salir">Cerrar sesión</button>
      <section id="resumen"></section>
      <section id="movimientos"></section>
      <section id="lista"></section>
      <section id="categorias"></section>
    </main>`

  document.querySelector('#usuario').textContent = user.email
  document.querySelector('#salir').addEventListener('click', () => supabase.auth.signOut())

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

let usuarioId

supabase.auth.onAuthStateChange((_evento, session) => {
  const nuevoId = session ? session.user.id : null
  if (nuevoId === usuarioId) return
  usuarioId = nuevoId

  if (session) mostrarApp(session.user)
  else mostrarAuth()
})