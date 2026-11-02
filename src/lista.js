import { supabase } from './supabase.js'
import { formatearEuros } from './formato.js'
import { mesActual, rangoMes } from './mes.js'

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

export function montarLista(contenedor, { alCambiar } = {}) {
  contenedor.innerHTML = `
    <h2>Movimientos del mes</h2>
    <p id="lista-mensaje" class="aviso" role="alert"></p>
    <ul id="lista-mov" class="movimientos"></ul>`

  const mensaje = contenedor.querySelector('#lista-mensaje')
  const ul = contenedor.querySelector('#lista-mov')

  let rango = rangoMes(mesActual())
  let peticion = 0

  async function cargar() {
    const mia = ++peticion

    // "Cargando…" solo al cambiar de mes, no al refrescar tras guardar o borrar
    if (ul.dataset.desde !== rango.desde) {
      const espera = document.createElement('li')
      espera.className = 'vacio'
      espera.textContent = 'Cargando…'
      ul.replaceChildren(espera)
    }

    const { data, error } = await supabase
      .from('transactions')
      .select('id, amount_cents, date, note, categories(name, type)')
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
      const tipo = mov.categories?.type ?? 'gasto'

      const li = document.createElement('li')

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
      importe.textContent = `${tipo === 'gasto' ? '−' : '+'}${formatearEuros(mov.amount_cents)}`

      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'borrar'
      btn.textContent = 'Borrar'
      btn.setAttribute('aria-label', `Borrar movimiento de ${formatearEuros(mov.amount_cents)}`)
      btn.addEventListener('click', () => borrar(mov))

      der.append(importe, btn)
      li.append(info, der)
      ul.append(li)
    }
  }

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
    rango = rangoMes(mes)
    return cargar()
  }

  cargar()

  return { recargar: cargar, cambiarMes }
}