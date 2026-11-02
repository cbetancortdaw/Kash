const pad = (n) => String(n).padStart(2, '0')

// { anio: 2026, mes: 11 }  (mes de 1 a 12)
export function mesActual() {
  const hoy = new Date()
  return { anio: hoy.getFullYear(), mes: hoy.getMonth() + 1 }
}

export function sumarMeses({ anio, mes }, n) {
  const d = new Date(anio, mes - 1 + n, 1)
  return { anio: d.getFullYear(), mes: d.getMonth() + 1 }
}

// Rango de fechas del mes: "desde" incluido, "hasta" excluido (1 del mes siguiente)
export function rangoMes(m) {
  const sig = sumarMeses(m, 1)
  return {
    desde: `${m.anio}-${pad(m.mes)}-01`,
    hasta: `${sig.anio}-${pad(sig.mes)}-01`,
  }
}

const formatoMes = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' })

// "Noviembre de 2026"
export function etiquetaMes({ anio, mes }) {
  const texto = formatoMes.format(new Date(anio, mes - 1, 1))
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}