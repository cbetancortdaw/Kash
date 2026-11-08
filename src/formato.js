// Convierte lo que escribe el usuario ("12,50", "1.234,56", "12.5") a céntimos.
// Devuelve null si el importe no es válido.
export function eurosACentimos(texto) {
  let t = String(texto).trim().replace(/[\s€]/g, '')
  if (!t) return null

  if (t.includes(',')) {
    // 1.234,56 → la coma es el decimal y los puntos son miles
    t = t.replace(/\./g, '').replace(',', '.')
  } else if (/^\d{1,3}(\.\d{3})+$/.test(t)) {
    // 1.234 o 1.234.567 → puntos de miles
    t = t.replace(/\./g, '')
  }

  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null

  const centimos = Math.round(parseFloat(t) * 100)
  return centimos > 0 && centimos <= 9999999999 ? centimos : null
}

// Céntimos a texto editable: 123456 → "1234,56"
export function centimosATexto(centimos) {
  const euros = Math.floor(centimos / 100)
  const resto = String(centimos % 100).padStart(2, '0')
  return `${euros},${resto}`
}

// Convierte céntimos a texto en español: 123456 → "1.234,56 €"
const formatoEuros = new Intl.NumberFormat('es-ES', {
  style: 'currency',
  currency: 'EUR',
  useGrouping: 'always',
})

export function formatearEuros(centimos) {
  return formatoEuros.format(centimos / 100)
}