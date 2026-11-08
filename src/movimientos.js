import { supabase } from './supabase.js'
import { eurosACentimos, formatearEuros } from './formato.js'
import { olvidarMeses } from './recurrentes.js'

// Fecha de hoy en formato AAAA-MM-DD, con la hora local (no UTC)
const hoy = () => new Date().toLocaleDateString('sv-SE')

function traducirError(error) {
  if (error.code === 'P0001') return error.message // mensajes de las funciones, ya en español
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
      <label>
        <span id="mov-fecha-etiqueta">Fecha</span>
        <input type="date" id="mov-fecha" required />
      </label>
      <label class="check">
        <input type="checkbox" id="mov-repite" />
        <span>Se repite cada mes</span>
      </label>
      <div id="mov-repeticion" class="grupo-campo repeticion" hidden>
        <label>Fecha final
          <input type="date" id="mov-fin" />
        </label>
        <label class="check">
          <input type="checkbox" id="mov-siempre" checked />
          <span>Sin fecha final (siempre)</span>
        </label>
        <p class="ayuda">Se repite el mismo día de cada mes. Si ese mes no tiene ese día, se usa el último.</p>
      </div>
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
  const etiquetaFecha = contenedor.querySelector('#mov-fecha-etiqueta')
  const repite = contenedor.querySelector('#mov-repite')
  const bloqueRepeticion = contenedor.querySelector('#mov-repeticion')
  const fin = contenedor.querySelector('#mov-fin')
  const siempre = contenedor.querySelector('#mov-siempre')
  const nota = contenedor.querySelector('#mov-nota')
  const mensaje = contenedor.querySelector('#mov-mensaje')

  let categorias = []
  fecha.value = hoy()

  function avisar(texto, ok = false) {
    mensaje.textContent = texto
    mensaje.classList.toggle('ok', ok)
  }

  const tipoActual = () => form.querySelector('input[name="tipo"]:checked').value

  function actualizarRepeticion() {
    bloqueRepeticion.hidden = !repite.checked
    etiquetaFecha.textContent = repite.checked ? 'Fecha de inicio' : 'Fecha'
    fin.disabled = siempre.checked
    if (siempre.checked) fin.value = ''
  }

  function pintarCategorias() {
    const previa = select.value
    select.replaceChildren()

    const delTipo = categorias.filter((c) => c.type === tipoActual())
    if (delTipo.length === 0) {
      select.append(new Option('No hay categorías disponibles', ''))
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
      .order('sort_order')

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
  repite.addEventListener('change', actualizarRepeticion)
  siempre.addEventListener('change', actualizarRepeticion)
  actualizarRepeticion()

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

    const seRepite = repite.checked
    let fechaFin = null

    if (seRepite && !siempre.checked) {
      if (!fin.value) {
        avisar('Elige la fecha final o marca «Sin fecha final».')
        return
      }
      if (fin.value < fecha.value) {
        avisar('La fecha final no puede ser anterior a la de inicio.')
        return
      }
      fechaFin = fin.value
    }

    e.submitter.disabled = true

    let error
    if (seRepite) {
      ;({ error } = await supabase.rpc('create_recurring', {
        p_category_id: select.value,
        p_amount_cents: centimos,
        p_start: fecha.value,
        p_end: fechaFin,
        p_note: nota.value.trim() || null,
      }))
    } else {
      // Movimiento suelto: fecha futura → pendiente; hoy o pasada → completado
      ;({ error } = await supabase.from('transactions').insert({
        category_id: select.value,
        amount_cents: centimos,
        date: fecha.value,
        note: nota.value.trim() || null,
        status: fecha.value > hoy() ? 'pendiente' : 'completado',
      }))
    }

    e.submitter.disabled = false

    if (error) {
      avisar(traducirError(error))
      return
    }

    olvidarMeses()
    importe.value = ''
    nota.value = ''
    repite.checked = false
    siempre.checked = true
    actualizarRepeticion()
    avisar(
      seRepite
        ? `Cobro mensual creado: ${formatearEuros(centimos)} cada mes.`
        : `Guardado: ${formatearEuros(centimos)}`,
      true
    )
    alGuardar?.()
    importe.focus()
  })

  cargarCategorias()

  return { recargarCategorias: cargarCategorias }
}