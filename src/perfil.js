import { supabase } from './supabase.js'

function traducirError(error) {
  const msg = (error.message || '').toLowerCase()
  if (msg.includes('reauthentication')) return 'Por seguridad, vuelve a iniciar sesión para cambiar la contraseña.'
  if (msg.includes('different from the old password')) return 'La nueva contraseña debe ser distinta de la actual.'
  if (msg.includes('password should be at least') || msg.includes('weak')) return 'La contraseña es demasiado corta o débil.'
  if (msg.includes('rate limit')) return 'Demasiados intentos. Espera unos minutos.'
  return 'Ha ocurrido un error. Inténtalo de nuevo.'
}

export function montarPerfil(contenedor, user, { alCambiarNombre } = {}) {
  contenedor.innerHTML = `
    <h2>Mis datos</h2>
    <form id="form-datos">
      <label>Nombre
        <input type="text" id="perfil-nombre" maxlength="50" autocomplete="given-name" required />
      </label>
      <label>Apellidos
        <input type="text" id="perfil-apellidos" maxlength="80" autocomplete="family-name" required />
      </label>
      <label>Correo electrónico
        <input type="email" id="perfil-correo" disabled />
      </label>
      <p id="datos-mensaje" class="aviso" role="alert"></p>
      <button type="submit">Guardar datos</button>
    </form>

    <h2 class="separado">Cambiar contraseña</h2>
    <form id="form-pass">
      <label>Contraseña nueva
        <input type="password" id="pass-nueva" minlength="8" autocomplete="new-password" required />
      </label>
      <label>Repite la contraseña nueva
        <input type="password" id="pass-repite" minlength="8" autocomplete="new-password" required />
      </label>
      <p id="pass-mensaje" class="aviso" role="alert"></p>
      <button type="submit">Cambiar contraseña</button>
    </form>

    <h2 class="separado">Borrar cuenta</h2>
    <p class="nota-borrado">Se borrarán tu cuenta y todos tus movimientos. No se puede deshacer.</p>
    <form id="form-borrar">
      <label>Para confirmar, escribe tu correo: <strong id="borrar-correo"></strong>
        <input type="email" id="borrar-texto" autocomplete="off" />
      </label>
      <p id="borrar-mensaje" class="aviso" role="alert"></p>
      <button type="submit" id="borrar-boton" class="peligro" disabled>Borrar mi cuenta</button>
    </form>`

  const q = (sel) => contenedor.querySelector(sel)

  function avisar(el, texto, ok = false) {
    el.textContent = texto
    el.classList.toggle('ok', ok)
  }

  // ---------- Datos ----------
  const nombreInput = q('#perfil-nombre')
  const apellidosInput = q('#perfil-apellidos')
  const datosMensaje = q('#datos-mensaje')
  q('#perfil-correo').value = user.email

  supabase
    .from('profiles')
    .select('display_name, last_name')
    .maybeSingle()
    .then(({ data }) => {
      if (!data) return
      nombreInput.value = data.display_name ?? ''
      apellidosInput.value = data.last_name ?? ''
    })

  q('#form-datos').addEventListener('submit', async (e) => {
    e.preventDefault()
    avisar(datosMensaje, '')

    const nombre = nombreInput.value.trim()
    const apellidos = apellidosInput.value.trim()
    if (!nombre || !apellidos) {
      avisar(datosMensaje, 'Escribe tu nombre y tus apellidos.')
      return
    }

    e.submitter.disabled = true
    const { data, error } = await supabase
      .from('profiles')
      .update({ display_name: nombre, last_name: apellidos })
      .eq('id', user.id)
      .select('display_name, last_name')
    e.submitter.disabled = false

    if (error || !data || data.length === 0) {
      avisar(datosMensaje, 'No se pudieron guardar los datos. Inténtalo de nuevo.')
      return
    }
    nombreInput.value = data[0].display_name
    apellidosInput.value = data[0].last_name
    avisar(datosMensaje, 'Datos guardados.', true)
    alCambiarNombre?.(`${data[0].display_name} ${data[0].last_name}`)
  })

  // ---------- Contraseña ----------
  const passMensaje = q('#pass-mensaje')

  q('#form-pass').addEventListener('submit', async (e) => {
    e.preventDefault()
    avisar(passMensaje, '')

    const nueva = q('#pass-nueva').value
    const repite = q('#pass-repite').value

    if (nueva !== repite) {
      avisar(passMensaje, 'Las contraseñas no coinciden.')
      return
    }

    e.submitter.disabled = true
    const { error } = await supabase.auth.updateUser({ password: nueva })
    e.submitter.disabled = false

    if (error) {
      avisar(passMensaje, traducirError(error))
      return
    }
    q('#form-pass').reset()
    avisar(passMensaje, 'Contraseña cambiada.', true)
  })

  // ---------- Borrar cuenta ----------
  const borrarTexto = q('#borrar-texto')
  const borrarBoton = q('#borrar-boton')
  const borrarMensaje = q('#borrar-mensaje')
  q('#borrar-correo').textContent = user.email

  const coincide = () => borrarTexto.value.trim().toLowerCase() === user.email.toLowerCase()

  borrarTexto.addEventListener('input', () => {
    borrarBoton.disabled = !coincide()
  })

  q('#form-borrar').addEventListener('submit', async (e) => {
    e.preventDefault()
    if (!coincide()) return
    avisar(borrarMensaje, '')
    borrarBoton.disabled = true

    const { error } = await supabase.rpc('delete_own_account')
    if (error) {
      console.error(error)
      borrarBoton.disabled = false
      avisar(borrarMensaje, 'No se pudo borrar la cuenta. Inténtalo de nuevo.')
      return
    }

    // La cuenta ya no existe: se limpia la sesión de este navegador
    await supabase.auth.signOut({ scope: 'local' })
  })
}