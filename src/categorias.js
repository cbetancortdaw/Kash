import { supabase } from './supabase.js'

const TIPOS = { gasto: 'Gastos', ingreso: 'Ingresos' }

function traducirError(error) {
  if (error.code === '23505') return 'Ya tienes una categoría con ese nombre en ese tipo.'
  if (error.code === '23503') return 'No puedes borrar una categoría que tiene movimientos.'
  return 'Ha ocurrido un error. Inténtalo de nuevo.'
}

export function montarCategorias(contenedor, { alCambiar } = {}) {
  contenedor.innerHTML = `
    <h2>Categorías</h2>
    <form id="form-categoria" class="fila">
      <input type="text" id="cat-nombre" maxlength="50" placeholder="Nombre (ej. Comida)" required />
      <select id="cat-tipo" aria-label="Tipo de categoría">
        <option value="gasto">Gasto</option>
        <option value="ingreso">Ingreso</option>
      </select>
      <button type="submit">Añadir</button>
    </form>
    <p id="cat-mensaje" role="alert"></p>
    <div id="cat-lista"></div>`

  const form = contenedor.querySelector('#form-categoria')
  const nombreInput = contenedor.querySelector('#cat-nombre')
  const tipoSelect = contenedor.querySelector('#cat-tipo')
  const mensaje = contenedor.querySelector('#cat-mensaje')
  const lista = contenedor.querySelector('#cat-lista')

  async function cargar() {
    const { data, error } = await supabase
      .from('categories')
      .select('id, name, type')
      .order('name')

    if (error) {
      mensaje.textContent = traducirError(error)
      return
    }
    pintar(data)
  }

  function pintar(categorias) {
    lista.replaceChildren()

    for (const [tipo, titulo] of Object.entries(TIPOS)) {
      const h3 = document.createElement('h3')
      h3.textContent = titulo

      const ul = document.createElement('ul')
      const delTipo = categorias.filter((c) => c.type === tipo)

      if (delTipo.length === 0) {
        const vacio = document.createElement('li')
        vacio.className = 'vacio'
        vacio.textContent = 'Aún no tienes categorías.'
        ul.append(vacio)
      }

      for (const cat of delTipo) {
        const li = document.createElement('li')

        const nombre = document.createElement('span')
        nombre.textContent = cat.name

        const btn = document.createElement('button')
        btn.type = 'button'
        btn.className = 'borrar'
        btn.textContent = 'Borrar'
        btn.setAttribute('aria-label', `Borrar ${cat.name}`)
        btn.addEventListener('click', () => borrar(cat))

        li.append(nombre, btn)
        ul.append(li)
      }

      lista.append(h3, ul)
    }
  }

  async function borrar(cat) {
    if (!confirm(`¿Borrar la categoría "${cat.name}"?`)) return
    mensaje.textContent = ''

    const { error } = await supabase.from('categories').delete().eq('id', cat.id)
    if (error) {
      mensaje.textContent = traducirError(error)
      return
    }
    await cargar()
    alCambiar?.()
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    const name = nombreInput.value.trim()
    if (!name) return

    mensaje.textContent = ''
    e.submitter.disabled = true

    const { error } = await supabase
      .from('categories')
      .insert({ name, type: tipoSelect.value })

    e.submitter.disabled = false

    if (error) {
      mensaje.textContent = traducirError(error)
      return
    }
    nombreInput.value = ''
    await cargar()
    alCambiar?.()
  })

  cargar()
}