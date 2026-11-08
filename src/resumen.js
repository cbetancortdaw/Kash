import { supabase } from './supabase.js'
import { formatearEuros } from './formato.js'
import { mesActual, sumarMeses, rangoMes, etiquetaMes } from './mes.js'
import { asegurarMes } from './recurrentes.js'

const TIPOS = { gasto: 'Gastos por categoría', ingreso: 'Ingresos por categoría' }

export function montarResumen(contenedor, { alCambiarMes } = {}) {
  contenedor.innerHTML = `
    <h2>Resumen</h2>
    <div class="selector-mes">
      <button type="button" id="mes-ant" aria-label="Mes anterior">‹</button>
      <strong id="mes-etiqueta" aria-live="polite"></strong>
      <button type="button" id="mes-sig" aria-label="Mes siguiente">›</button>
    </div>
    <p id="res-mensaje" class="aviso" role="alert"></p>
    <dl class="totales">
      <div><dt>Ingresos</dt><dd id="tot-ingresos" class="importe ingreso"></dd></div>
      <div><dt>Gastos</dt><dd id="tot-gastos" class="importe gasto"></dd></div>
      <div><dt>Balance</dt><dd id="tot-balance" class="importe"></dd></div>
    </dl>
    <div id="res-pendiente" class="pendiente-resumen" hidden>
      <p class="pendiente-titulo">Pendiente este mes</p>
      <div class="pendiente-linea"><span>Gastos previstos</span><span id="pend-gastos" class="importe gasto"></span></div>
      <div class="pendiente-linea"><span>Ingresos previstos</span><span id="pend-ingresos" class="importe ingreso"></span></div>
    </div>
    <div id="res-categorias"></div>`

  const etiqueta = contenedor.querySelector('#mes-etiqueta')
  const mensaje = contenedor.querySelector('#res-mensaje')
  const totIngresos = contenedor.querySelector('#tot-ingresos')
  const totGastos = contenedor.querySelector('#tot-gastos')
  const totBalance = contenedor.querySelector('#tot-balance')
  const bloquePendiente = contenedor.querySelector('#res-pendiente')
  const pendGastos = contenedor.querySelector('#pend-gastos')
  const pendIngresos = contenedor.querySelector('#pend-ingresos')
  const bloqueCategorias = contenedor.querySelector('#res-categorias')

  let mes = mesActual()
  let peticion = 0

  async function cargar() {
    const mia = ++peticion
    etiqueta.textContent = etiquetaMes(mes)
    const { desde, hasta } = rangoMes(mes)

    // "Cargando…" solo al cambiar de mes
    if (bloqueCategorias.dataset.desde !== desde) {
      mensaje.className = 'aviso neutro'
      mensaje.textContent = 'Cargando…'
      totIngresos.textContent = '…'
      totGastos.textContent = '…'
      totBalance.textContent = '…'
      totBalance.className = 'importe'
      bloquePendiente.hidden = true
      bloqueCategorias.replaceChildren()
    }

    await asegurarMes(desde)

    const { data, error } = await supabase
      .from('transactions')
      .select('amount_cents, status, categories(name, type)')
      .gte('date', desde)
      .lt('date', hasta)

    if (mia !== peticion) return // llegó tarde: ya se pidió otro mes

    mensaje.className = 'aviso'

    if (error) {
      mensaje.textContent = 'No se pudo cargar el resumen.'
      return
    }
    mensaje.textContent = ''
    bloqueCategorias.dataset.desde = desde
    pintar(data)
  }

  function pintar(movimientos) {
    const totales = { gasto: 0, ingreso: 0 }
    const pendiente = { gasto: 0, ingreso: 0 }
    const porCategoria = { gasto: new Map(), ingreso: new Map() }

    for (const m of movimientos) {
      const tipo = m.categories?.type
      if (!tipo) continue

      // Los pendientes no cuentan en el balance ni en las barras
      if (m.status === 'pendiente') {
        pendiente[tipo] += m.amount_cents
        continue
      }

      const nombre = m.categories.name
      totales[tipo] += m.amount_cents
      porCategoria[tipo].set(nombre, (porCategoria[tipo].get(nombre) ?? 0) + m.amount_cents)
    }

    const balance = totales.ingreso - totales.gasto
    totIngresos.textContent = formatearEuros(totales.ingreso)
    totGastos.textContent = formatearEuros(totales.gasto)
    totBalance.textContent = formatearEuros(balance)
    totBalance.className = `importe ${balance < 0 ? 'gasto' : 'ingreso'}`

    bloquePendiente.hidden = pendiente.gasto === 0 && pendiente.ingreso === 0
    pendGastos.textContent = formatearEuros(pendiente.gasto)
    pendIngresos.textContent = formatearEuros(pendiente.ingreso)

    bloqueCategorias.replaceChildren()
    for (const [tipo, titulo] of Object.entries(TIPOS)) {
      const h3 = document.createElement('h3')
      h3.textContent = titulo

      const ul = document.createElement('ul')
      const filas = [...porCategoria[tipo].entries()].sort((a, b) => b[1] - a[1])

      if (filas.length === 0) {
        const vacio = document.createElement('li')
        vacio.className = 'vacio'
        vacio.textContent = tipo === 'gasto' ? 'Sin gastos este mes.' : 'Sin ingresos este mes.'
        ul.append(vacio)
      }

      for (const [nombre, centimos] of filas) {
        const pct = Math.round((centimos / totales[tipo]) * 100)

        const li = document.createElement('li')
        li.className = 'cat-fila'

        const cab = document.createElement('div')
        cab.className = 'cat-cab'

        const izq = document.createElement('span')
        izq.textContent = nombre

        const porcentaje = document.createElement('span')
        porcentaje.className = 'pct'
        porcentaje.textContent = `${pct} %`
        izq.append(porcentaje)

        const importe = document.createElement('span')
        importe.className = `importe ${tipo}`
        importe.textContent = formatearEuros(centimos)

        cab.append(izq, importe)

        const barra = document.createElement('div')
        barra.className = 'barra'
        const relleno = document.createElement('div')
        relleno.className = `relleno ${tipo}`
        relleno.style.width = `${pct}%`
        barra.append(relleno)

        li.append(cab, barra)
        ul.append(li)
      }

      bloqueCategorias.append(h3, ul)
    }
  }

  function moverMes(n) {
    mes = sumarMeses(mes, n)
    alCambiarMes?.(mes)
    cargar()
  }

  contenedor.querySelector('#mes-ant').addEventListener('click', () => moverMes(-1))
  contenedor.querySelector('#mes-sig').addEventListener('click', () => moverMes(1))

  cargar()

  return { recargar: cargar }
}