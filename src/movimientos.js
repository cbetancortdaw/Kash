import { supabase } from './supabase.js'
import { eurosACentimos, formatearEuros } from './formato.js'

// Fecha de hoy en formato AAAA-MM-DD, con la hora local (no UTC)
const hoy = () => new Date().toLocaleDateString('sv-SE')

function traducirError(error) {
  if (error.code === '23503') return 'La categoría elegida ya no existe.'
  if (error.code === '42501') return 'No tienes permiso para guardar este movimiento.'
  if (error.code === '23514') return 'Alguno de los datos no es válido.'
  return 'Ha ocurrido un error. Inténtalo de nuevo.'
}

export function montarMovimientos(contenedor, { alGuardar } = {}) {
  contenedor.innerHTML = `
    <h2>Nuevo movimiento</h2>
    <form id="form-mov">
      <div class="segmento" role="radiogroup" aria-label="Tipo de movimiento">
        <label><input type="radio" name="tipo" value="gasto" checked /> Gasto</label>
        <label><input type="radio" name="tipo" value="ingreso" /> Ingreso</label>
      </div>
      <label>Importe (€)
        <input type="text" id="mov-importe" inputmode="decimal" placeholder="0,00" autocomplete="off" required />
      </label>
      <label>Categoría
        <select id="mov-categoria"></select>
      </label>
      <label>Fecha
        <input type="date" id="mov-fecha" required />
      </label>
      <label>Nota (opcional)
        <input type="text" id="mov-nota" maxlength="200" />
      </label>
      <p id="mov-mensaje" class="aviso" role="alert"></p>
      <button type="submit">Guardar</button>
    </form>`

  const form = contenedor.querySelector('#form-mov')
  const importe = contenedor.querySelector('#mov-importe')
  const select = contenedor.querySelector('#mov-categoria')
  const fecha = contenedor.querySelector('#mov-fecha')
  const nota = contenedor.querySelector('#mov-nota')
  const mensaje = contenedor.querySelector('#mov-mensaje')

  let categorias = []
  fecha.value = hoy()

  function avisar(texto, ok = false) {
    mensaje.textContent = texto
    mensaje.classList.toggle('ok', ok)
  }

  const tipoActual = () => form.querySelector('input[name="tipo"]:checked').value

  function pintarCategorias() {
    const previa = select.value
    select.replaceChildren()

    const delTipo = categorias.filter((c) => c.type === tipoActual())
    if (delTipo.length === 0) {
      select.append(new Option(`No tienes categorías de ${tipoActual()}. Créalas abajo.`, ''))
      select.disabled = true
      return
    }

    select.disabled = false
    for (const c of delTipo) select.append(new Option(c.name, c.id))
    if (delTipo.some((c) => c.id === previa)) select.value = previa
  }

  async function cargarCategorias() {
    const { data, error } = await supabase
      .from('categories')
      .select('id, name, type')
      .order('name')

    if (error) {
      avisar(traducirError(error))
      return
    }
    categorias = data
    pintarCategorias()
  }

  form.querySelectorAll('input[name="tipo"]').forEach((radio) => {
    radio.addEventListener('change', pintarCategorias)
  })

  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    avisar('')

    const centimos = eurosACentimos(importe.value)
    if (centimos === null) {
      avisar('Escribe un importe válido mayor que 0, por ejemplo 12,50.')
      return
    }
    if (!select.value) {
      avisar('Elige una categoría.')
      return
    }

    e.submitter.disabled = true

    const { error } = await supabase.from('transactions').insert({
      category_id: select.value,
      amount_cents: centimos,
      date: fecha.value,
      note: nota.value.trim() || null,
    })

    e.submitter.disabled = false

    if (error) {
      avisar(traducirError(error))
      return
    }

    importe.value = ''
    nota.value = ''
    avisar(`Guardado: ${formatearEuros(centimos)}`, true)
    alGuardar?.()
    importe.focus()
  })

  cargarCategorias()

  return { recargarCategorias: cargarCategorias }
}