import { supabase } from './supabase.js'
import { formatearEuros, eurosACentimos, centimosATexto } from './formato.js'
import { mesActual, rangoMes } from './mes.js'
import { asegurarMes, olvidarMeses } from './recurrentes.js'

const formatoFecha = new Intl.DateTimeFormat('es-ES', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

// "2026-10-28" → "28 oct 2026". Se construye la fecha a mano para evitar
// desfases de zona horaria que aparecen con new Date("2026-10-28").
function formatearFecha(texto) {
  const [anio, mes, dia] = texto.split('-').map(Number)
  return formatoFecha.format(new Date(anio, mes - 1, dia))
}

function crearChip(texto, clase) {
  const chip = document.createElement('span')
  chip.className = `chip ${clase}`
  chip.textContent = texto
  return chip
}

function crearBoton(texto, clase, etiquetaAria, accion) {
  const b = document.createElement('button')
  b.type = 'button'
  b.className = clase
  b.textContent = texto
  b.setAttribute('aria-label', etiquetaAria)
  b.addEventListener('click', accion)
  return b
}

export function montarLista(contenedor, { alCambiar } = {}) {
  contenedor.innerHTML = `
    <h2>Movimientos del mes</h2>
    <p id="lista-mensaje" class="aviso" role="alert"></p>
    <ul id="lista-mov" class="movimientos"></ul>`

  const mensaje = contenedor.querySelector('#lista-mensaje')
  const ul = contenedor.querySelector('#lista-mov')

  let rango = rangoMes(mesActual())
  let peticion = 0
  let datosActuales = []
  let categorias = null // se carga la primera vez que se pulsa "Editar"
  let editandoId = null

  async function cargar() {
    const mia = ++peticion

    // "Cargando…" solo al cambiar de mes, no al refrescar tras guardar o borrar
    if (ul.dataset.desde !== rango.desde) {
      const espera = document.createElement('li')
      espera.className = 'vacio'
      espera.textContent = 'Cargando…'
      ul.replaceChildren(espera)
    }

    // Antes de leer, se crean los cobros repetidos que falten en este mes
    await asegurarMes(rango.desde)

    const { data, error } = await supabase
      .from('transactions')
      .select(
        'id, category_id, amount_cents, date, note, status, completed_at, recurring_id, occurrence_date, recurring_items(end_date), categories(name, type)'
      )
      .gte('date', rango.desde)
      .lt('date', rango.hasta)
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })

    if (mia !== peticion) return // llegó tarde: ya se pidió otro mes

    if (error) {
      ul.replaceChildren()
      mensaje.textContent = 'No se pudieron cargar los movimientos.'
      return
    }
    mensaje.textContent = ''
    ul.dataset.desde = rango.desde
    datosActuales = data
    pintar(data)
  }

  function pintar(movimientos) {
    ul.replaceChildren()

    if (movimientos.length === 0) {
      const vacio = document.createElement('li')
      vacio.className = 'vacio'
      vacio.textContent = 'No hay movimientos en este mes. Crea uno en la pestaña Añadir.'
      ul.append(vacio)
      return
    }

    for (const mov of movimientos) {
      if (mov.id === editandoId) {
        ul.append(crearFormEdicion(mov))
        continue
      }

      const tipo = mov.categories?.type ?? 'gasto'
      const pendiente = mov.status === 'pendiente'
      // Se atenúan los cobros completados (los marcados con el botón y los de meses pasados)
      const hecho = mov.status === 'completado' && mov.completed_at !== null
      const serie = mov.recurring_id !== null
      const importeTexto = formatearEuros(mov.amount_cents)

      const li = document.createElement('li')
      if (pendiente) li.classList.add('mov-pendiente')
      if (hecho) li.classList.add('mov-hecho')

      const info = document.createElement('div')
      info.className = 'mov-info'

      const cat = document.createElement('span')
      cat.className = 'mov-cat'
      cat.textContent = mov.categories?.name ?? 'Sin categoría'

      const sub = document.createElement('span')
      sub.className = 'mov-sub'
      sub.textContent = mov.note
        ? `${formatearFecha(mov.date)} · ${mov.note}`
        : formatearFecha(mov.date)

      info.append(cat, sub)

      const der = document.createElement('div')
      der.className = 'mov-der'

      const importe = document.createElement('span')
      importe.className = `importe ${tipo}`
      importe.textContent = `${tipo === 'gasto' ? '−' : '+'}${importeTexto}`

      const acciones = document.createElement('div')
      acciones.className = 'mov-acciones'

      if (pendiente) {
        acciones.append(
          crearBoton('Completar', 'completar', `Completar movimiento de ${importeTexto}`, () =>
            cambiarEstado(mov, 'completado')
          )
        )
      }
      if (hecho) {
        acciones.append(
          crearBoton('Deshacer', 'editar', `Volver a pendiente el movimiento de ${importeTexto}`, () =>
            cambiarEstado(mov, 'pendiente')
          )
        )
      }
      acciones.append(
        crearBoton('Editar', 'editar', `Editar movimiento de ${importeTexto}`, () => editar(mov))
      )

      if (!serie) {
        acciones.append(
          crearBoton('Borrar', 'borrar', `Borrar movimiento de ${importeTexto}`, () => borrar(mov))
        )
      } else if (pendiente) {
        // En un cobro repetido, borrar quita este mes y los siguientes
        acciones.append(
          crearBoton('Borrar', 'borrar', `Borrar el cobro de ${importeTexto} de este mes y los siguientes`, () =>
            dejarDeRepetir(mov)
          )
        )
      }

      der.append(importe, acciones)
      li.append(info, der)
      ul.append(li)
    }
  }

  // ---------- Completar / deshacer ----------
  async function cambiarEstado(mov, estado) {
    mensaje.textContent = ''

    const { data, error } = await supabase
      .from('transactions')
      .update({
        status: estado,
        completed_at: estado === 'completado' ? new Date().toISOString() : null,
      })
      .eq('id', mov.id)
      .select('id')

    if (error || !data || data.length === 0) {
      mensaje.textContent = 'No se pudo actualizar el movimiento.'
      return
    }
    await cargar()
    alCambiar?.()
  }

  // ---------- Dejar de repetir ----------
  async function dejarDeRepetir(mov) {
    const nombre = mov.note || mov.categories?.name || 'este cobro'
    const ok = confirm(
      `¿Borrar «${nombre}» de este mes y de los siguientes? Lo que ya está completado se mantiene.`
    )
    if (!ok) return
    mensaje.textContent = ''

    // Último día del mes anterior al que estás viendo
    const [anio, mes] = rango.desde.split('-').map(Number)
    const finAnterior = new Date(anio, mes - 1, 0).toLocaleDateString('sv-SE')

    const { error } = await supabase.rpc('set_recurring_end', {
      p_recurring: mov.recurring_id,
      p_end: finAnterior,
    })
    if (error) {
      mensaje.textContent = 'No se pudo borrar el cobro.'
      return
    }
    olvidarMeses()
    await cargar()
    alCambiar?.()
  }

  // ---------- Edición ----------
  async function editar(mov) {
    mensaje.textContent = ''

    if (!categorias) {
      const { data, error } = await supabase
        .from('categories')
        .select('id, name, type')
        .order('sort_order')
      if (error) {
        mensaje.textContent = 'No se pudieron cargar las categorías.'
        return
      }
      categorias = data
    }

    editandoId = mov.id
    pintar(datosActuales)
  }

  function crearFormEdicion(mov) {
    const serie = mov.recurring_id !== null

    const li = document.createElement('li')
    li.className = 'editando'

    const form = document.createElement('form')
    form.className = 'form-edicion'
    form.innerHTML = `
      <label>Importe (€)
        <input type="text" name="importe" inputmode="decimal" autocomplete="off" required />
      </label>
      <label>Categoría
        <select name="categoria" required></select>
      </label>
      <label>Fecha
        <input type="date" name="fecha" required />
      </label>
      <label>Estado
        <select name="estado">
          <option value="completado">Completado</option>
          <option value="pendiente">Pendiente</option>
        </select>
      </label>
      <label>Nota (opcional)
        <input type="text" name="nota" maxlength="200" />
      </label>
      ${
        serie
          ? `<label>Repetir hasta (opcional)
              <input type="date" name="fin" />
            </label>
            <p class="ayuda">Si lo dejas vacío, se repite siempre. Los demás cambios solo afectan a este mes.</p>`
          : ''
      }
      <p class="aviso" role="alert"></p>
      <div class="acciones-edicion">
        <button type="submit">Guardar</button>
        <button type="button" class="secundario" data-accion="cancelar">Cancelar</button>
      </div>`

    const select = form.elements.categoria
    for (const [tipo, titulo] of [['gasto', 'Gastos'], ['ingreso', 'Ingresos']]) {
      const grupo = document.createElement('optgroup')
      grupo.label = titulo
      for (const c of categorias.filter((c) => c.type === tipo)) {
        grupo.append(new Option(c.name, c.id))
      }
      select.append(grupo)
    }

    form.elements.importe.value = centimosATexto(mov.amount_cents)
    select.value = mov.category_id
    form.elements.fecha.value = mov.date
    form.elements.estado.value = mov.status
    form.elements.nota.value = mov.note ?? ''
    if (serie) form.elements.fin.value = mov.recurring_items?.end_date ?? ''

    const aviso = form.querySelector('.aviso')

    form.querySelector('[data-accion="cancelar"]').addEventListener('click', () => {
      editandoId = null
      pintar(datosActuales)
    })

    form.addEventListener('submit', async (e) => {
      e.preventDefault()
      aviso.textContent = ''

      const centimos = eurosACentimos(form.elements.importe.value)
      if (centimos === null) {
        aviso.textContent = 'Escribe un importe válido mayor que 0, por ejemplo 12,50.'
        return
      }

      const finNuevo = serie ? form.elements.fin.value || null : null
      const finActual = serie ? mov.recurring_items?.end_date ?? null : null
      if (serie && finNuevo && finNuevo < mov.occurrence_date) {
        aviso.textContent =
          'La fecha final no puede ser anterior a este cobro. Para dejar de repetir desde este mes usa «Dejar de repetir».'
        return
      }

      // Si un pendiente pasa a completado desde aquí, también se atenúa
      const nuevoEstado = form.elements.estado.value
      let completadoEn = null
      if (nuevoEstado === 'completado') {
        completadoEn = mov.completed_at ?? (mov.status === 'pendiente' ? new Date().toISOString() : null)
      }

      e.submitter.disabled = true
      const { data, error } = await supabase
        .from('transactions')
        .update({
          category_id: select.value,
          amount_cents: centimos,
          date: form.elements.fecha.value,
          note: form.elements.nota.value.trim() || null,
          status: nuevoEstado,
          completed_at: completadoEn,
        })
        .eq('id', mov.id)
        .select('id')

      if (error || !data || data.length === 0) {
        e.submitter.disabled = false
        aviso.textContent = 'No se pudo guardar el movimiento. Inténtalo de nuevo.'
        return
      }

      if (serie && finNuevo !== finActual) {
        const { error: errorFin } = await supabase.rpc('set_recurring_end', {
          p_recurring: mov.recurring_id,
          p_end: finNuevo,
        })
        if (errorFin) {
          e.submitter.disabled = false
          aviso.textContent = 'Se guardó el movimiento, pero no se pudo cambiar la fecha final.'
          return
        }
        olvidarMeses()
      }

      e.submitter.disabled = false
      editandoId = null
      await cargar()
      alCambiar?.()
    })

    li.append(form)
    return li
  }

  // ---------- Borrado (solo movimientos sueltos) ----------
  async function borrar(mov) {
    if (!confirm(`¿Borrar este movimiento de ${formatearEuros(mov.amount_cents)}?`)) return
    mensaje.textContent = ''

    const { error } = await supabase.from('transactions').delete().eq('id', mov.id)
    if (error) {
      mensaje.textContent = 'No se pudo borrar el movimiento.'
      return
    }
    await cargar()
    alCambiar?.()
  }

  function cambiarMes(mes) {
    editandoId = null
    rango = rangoMes(mes)
    return cargar()
  }

  cargar()

  return { recargar: cargar, cambiarMes }
}