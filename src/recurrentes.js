import { supabase } from './supabase.js'

const asegurados = new Map() // 'AAAA-MM-01' → promesa

// Genera los cobros repetidos que falten en ese mes (una sola vez por sesión)
export function asegurarMes(desde) {
  if (!asegurados.has(desde)) {
    const promesa = supabase.rpc('ensure_recurring_month', { p_month: desde }).then(({ error }) => {
      if (error) {
        asegurados.delete(desde)
        console.error(error)
      }
    })
    asegurados.set(desde, promesa)
  }
  return asegurados.get(desde)
}

// Hay que llamarla cuando cambia una serie (crear, cambiar la fecha final, dejar de repetir)
export function olvidarMeses() {
  asegurados.clear()
}