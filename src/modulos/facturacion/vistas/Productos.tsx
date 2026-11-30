import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Aviso } from '../../../componentes/Aviso'
import { Boton } from '../../../componentes/Boton'
import { Cargando, Vacio } from '../../../componentes/Cargando'
import { Paginacion } from '../../../componentes/Paginacion'
import { ErrorApi } from '../../../nucleo/api/errores'
import { Si } from '../../../nucleo/autorizacion/Protegido'
import { Permisos } from '../../../nucleo/autorizacion/permisos'
import { useConfirmar } from '../../../nucleo/hooks/useConfirmar'
import { useMensaje } from '../../../nucleo/mensajes/ProveedorMensajes'
import { DialogoProducto } from '../componentes/DialogoProducto'
import { productosServicio } from '../servicios/facturacionServicio'
import type { CatalogosSunat, ProductoEnLista } from '../tipos'
import { inventarioServicio, type Categoria } from '../../inventario/servicios/inventarioServicio'
import '../comprobantes-lista.css'
import { EtiquetaSucursal } from '../../../componentes/EtiquetaSucursal'

/** Diseño 15 nov: el precio con S/ y de 2 a 4 decimales (los que tiene). */
const precio = new Intl.NumberFormat('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 4 })

/** Diseño 15 nov: el IGV en corto para la tabla (el nombre completo queda en el «title»). */
function igvCorto(codigo: string): string | undefined {
  if (codigo === '10') return 'Gravado'
  if (codigo === '17') return 'IVAP'
  if (codigo === '20') return 'Exonerado'
  if (codigo === '30') return 'Inafecto'
  if (codigo === '40') return 'Exportación'
  if (/^(1[1-6]|21|3[1-7])$/.test(codigo)) return 'Gratuito'
  return undefined
}

/** «Unidad (bienes)» → «Unidad»; «Kilogramo» → «Kilogramo». */
function unidadCorta(nombre: string | undefined): string | undefined {
  return nombre?.replace(/\s*\(.*\)\s*$/, '')
}

/**
 * Lo que vende esta empresa.
 *
 * El stock no está aquí: es el módulo de inventario (052). De aquí sale si el
 * producto se cuenta («Controla stock») y su categoría.
 */
export function Productos() {
  const navegar = useNavigate()
  const { pedir, dialogo: confirmacion } = useConfirmar()
  const mensaje = useMensaje()

  const [q, setQ] = useState('')
  // 24 oct: filtros, orden y páginas.
  const [estado, setEstado] = useState('activos')
  const [unidad, setUnidad] = useState('')
  const [afectacion, setAfectacion] = useState('')
  const [orden, setOrden] = useState('recientes')
  // 052: categoría y «controla stock».
  const [categoria, setCategoria] = useState('')
  const [stock, setStock] = useState('')
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [inventario, setInventario] = useState(false)
  const [pagina, setPagina] = useState(1)
  const [porPagina, setPorPagina] = useState(20)
  const [total, setTotal] = useState(0)

  const [productos, setProductos] = useState<ProductoEnLista[]>()
  const [catalogos, setCatalogos] = useState<CatalogosSunat>()

  // ═══════════════════════════════════════════════════════════════════════════
  // UN ESTADO PROPIO PARA EL FALLO DE LOS CATÁLOGOS, y no «no hay catálogos».
  //
  // Antes el aviso salía con `!catalogos && !cargando`, usando el `cargando` de
  // la LISTA como si dijera algo de los catálogos. Son dos llamadas distintas y
  // llegan cuando les toca: en cuanto la lista contestaba, `cargando` se
  // apagaba, los catálogos seguían en camino, y el aviso de «no se pudieron
  // cargar» parpadeaba un instante antes de desaparecer solo.
  //
  // Un aviso que aparece y se va sin que nadie haya hecho nada es peor que no
  // tenerlo: enseña a no leerlos.
  // ═══════════════════════════════════════════════════════════════════════════
  const [catalogosFallaron, setCatalogosFallaron] = useState(false)
  const [cargando, setCargando] = useState(true)

  // EL FALLO DE CARGA SE QUEDA EN BANDA y no en ventana: si la lista no baja,
  // detrás de la ventana no hay nada que mirar, y hacer cerrar un aviso para
  // ver una pantalla vacía es trabajo por gusto. En ventana solo va lo que es
  // consecuencia de algo que se acaba de pulsar.
  const [errorCarga, setErrorCarga] = useState<string>()

  const [editando, setEditando] = useState<ProductoEnLista>()
  const [creando, setCreando] = useState(false)

  // Los catálogos de SUNAT, una sola vez. Vienen del back porque son los mismos
  // códigos que usa la línea de una factura: escritos dos veces, el día que
  // cambie uno el otro se queda atrás.
  useEffect(() => {
    let vivo = true
    void (async () => {
      try {
        const c = await productosServicio.catalogos()
        if (vivo) setCatalogos(c)
      } catch { if (vivo) setCatalogosFallaron(true) }
    })()
    inventarioServicio.categorias().then(c => { if (vivo) setCategorias(c) }).catch(() => { /* sin categorías */ })
    inventarioServicio.estado().then(e => { if (vivo) setInventario(e.encendido) }).catch(() => { /* sin inventario */ })
    return () => { vivo = false }
  }, [])

  async function cargar() {
    setCargando(true)
    try {
      const r = await productosServicio.pagina({ q, unidad, afectacion, estado, orden, pagina, porPagina, categoriaId: categoria, stock })
      setProductos(r.filas)
      setTotal(r.total)
      setErrorCarga(undefined)
    } catch (e) {
      setErrorCarga(e instanceof ErrorApi ? e.message : 'No se pudieron cargar los productos.')
    } finally {
      setCargando(false)
    }
  }

  const primeraCarga = useRef(true)

  // LA PRIMERA CARGA NO ESPERA. Los 300 ms son para no preguntarle al servidor
  // en cada tecla mientras se escribe; al entrar en la pantalla no hay nada que
  // esperar, y ese retraso era medio segundo de «Cargando…» en blanco cada vez
  // que alguien abría la pestaña. Se paga sin ganar nada.
  useEffect(() => {
    if (primeraCarga.current) {
      primeraCarga.current = false
      void cargar()
      return
    }

    const t = setTimeout(() => { void cargar() }, 300)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, estado, unidad, afectacion, orden, pagina, porPagina, categoria, stock])

  const nombreAfectacion = (codigo: string) =>
    catalogos?.afectaciones.find(a => a.codigo === codigo)?.nombre ?? codigo
  const unidades: Record<string, string> = Object.fromEntries((catalogos?.unidades ?? []).map(u => [u.codigo, u.nombre]))

  async function desactivar(p: ProductoEnLista) {
    const seguro = await pedir({
      titulo: `Desactivar ${p.codigo}`,
      confirmar: 'Desactivar',
      tono: 'peligro',
      mensaje: (
        <>
          <p>Dejará de salir al armar un comprobante.</p>
          <p>
            <strong>No se borra nada.</strong> Los comprobantes que ya lo
            incluyen siguen igual.
          </p>
        </>
      ),
    })
    if (!seguro) return

    try {
      const r = await productosServicio.desactivar(p.id)
      mensaje.bien(r.mensaje)
      await cargar()
    } catch (e) {
      mensaje.error(e instanceof ErrorApi ? e.message : 'No se pudo desactivar.')
    }
  }

  async function reactivar(p: ProductoEnLista) {
    try {
      const r = await productosServicio.reactivar(p.id)
      mensaje.bien(r.mensaje)
      await cargar()
    } catch (e) {
      mensaje.error(e instanceof ErrorApi ? e.message : 'No se pudo reactivar.')
    }
  }

  return (
    <>
      <div className="encabezado-pagina cmp-encab">
        {/* Sin pestañas desde el 12 de octubre: Comprobantes, Clientes y
            Productos están en el menú de la izquierda. */}
        <div>
          <h1 className="titulo-pagina">Productos{total > 0 && <span className="lst-cuenta">{total} en total</span>}<EtiquetaSucursal empresa /></h1>
          <p className="bajada-pagina">
            Lo que vendes, con su precio y su IGV.
            {inventario ? ' El stock está en Inventario › Stock.' : ''}
          </p>
        </div>

        <Si puede={Permisos.Facturacion.ProductosGestionar}>
          <div className="botonera">
            {/* 22 oct: importar (o cambiar precios de golpe) desde Excel. */}
            <Boton estilo="secundario" onClick={() => navegar('/facturacion/productos/importar')}>
              Importar desde Excel
            </Boton>
            <Boton onClick={() => setCreando(true)} disabled={!catalogos}>
              Nuevo producto
            </Boton>
          </div>
        </Si>
      </div>


      {errorCarga && <Aviso>{errorCarga}</Aviso>}

      {catalogosFallaron && (
        <Aviso tono="ojo">
          No se pudieron cargar los catálogos de SUNAT, así que no se puede dar
          de alta nada. Recarga la página.
        </Aviso>
      )}

      {/* Diseño 15 nov: filtros y tabla en una sola caja; filtros en una fila. */}
      <div className="lst-caja">
      <div className="lst-filtros">
        <label className="lst-buscar">
          <span className="solo-lector">Buscar</span>
          <input
            value={q}
            onChange={e => { setQ(e.target.value); setPagina(1) }}
            placeholder="Buscar por código o descripción"
            autoFocus
          />
        </label>

        {/* 24 oct: filtros y orden */}
        <label>
          <span className="solo-lector">Unidad</span>
          <select value={unidad} onChange={e => { setUnidad(e.target.value); setPagina(1) }}>
            <option value="">Unidad: todas</option>
            {(catalogos?.unidades ?? []).map(u => <option key={u.codigo} value={u.codigo}>{u.nombre}</option>)}
          </select>
        </label>
        <label>
          <span className="solo-lector">IGV</span>
          <select value={afectacion} onChange={e => { setAfectacion(e.target.value); setPagina(1) }}>
            <option value="">IGV: todos</option>
            {(catalogos?.afectaciones ?? []).map(a => <option key={a.codigo} value={a.codigo}>{a.nombre}</option>)}
          </select>
        </label>
        <label>
          <span className="solo-lector">Estado</span>
          <select value={estado} onChange={e => { setEstado(e.target.value); setPagina(1) }}>
            <option value="activos">Activos</option>
            <option value="inactivos">Desactivados</option>
            <option value="todos">Todos</option>
          </select>
        </label>
        {categorias.length > 0 && (
          <label>
            <span className="solo-lector">Categoría</span>
            <select value={categoria} onChange={e => { setCategoria(e.target.value); setPagina(1) }}>
              <option value="">Categoría: todas</option>
              {categorias.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </label>
        )}
        {inventario && (
          <label>
            <span className="solo-lector">Stock</span>
            <select value={stock} onChange={e => { setStock(e.target.value); setPagina(1) }}>
              <option value="">Stock: todos</option>
              <option value="controla">Controlan stock</option>
              <option value="no_controla">No controlan</option>
            </select>
          </label>
        )}
        <label>
          <span className="solo-lector">Orden</span>
          <select value={orden} onChange={e => { setOrden(e.target.value); setPagina(1) }}>
            <option value="recientes">Más recientes</option>
            <option value="az">A–Z</option>
          </select>
        </label>
      </div>

      <div className="bloque sin-relleno lst-tabla">
        {cargando && !productos ? (
          <div className="relleno"><Cargando /></div>
        ) : productos && productos.length > 0 ? (
          <table className="tabla lst">
            <thead>
              <tr>
                <th>Producto</th>
                <th>Unidad</th>
                <th>IGV</th>
                <th>Código SUNAT</th>
                <th className="derecha">Precio</th>
                <th aria-label="Acciones" />
              </tr>
            </thead>

            <tbody>
              {productos.map(p => (
                <tr key={p.id} className={p.activo ? undefined : 'apagada'}>
                  <td className="lst-nombre">
                    <div className="principal" title={p.descripcion}>{p.descripcion}{!p.activo && <span className="lst-inactivo">Inactivo</span>}{p.esKit && <span className="etiqueta acento" title="Venderlo descuenta sus componentes"> Kit</span>}{p.esModelo && <span className="etiqueta acento" title="Se venden sus variantes"> Modelo · {p.variantes ?? 0} variante{p.variantes === 1 ? '' : 's'}</span>}</div>
                    <div className="secundario">
                      <span className="mono">{p.codigo}</span>
                      {p.categoria && <> · {p.categoria}</>}
                      {inventario && p.controlaStock === false && p.unidadMedida !== 'ZZ' && !p.esKit && !p.esModelo && <> · no controla stock</>}
                    </div>
                  </td>

                  <td className="secundario lst-unidad" title={unidades[p.unidadMedida] ?? p.unidadMedida}>
                    {p.unidadMedida === 'ZZ' ? 'Servicio' : unidadCorta(unidades[p.unidadMedida]) ?? p.unidadMedida} <span className="mono">{p.unidadMedida}</span>
                  </td>

                  <td>
                    <span className={`lst-igv a${p.tipoAfectacion}`} title={nombreAfectacion(p.tipoAfectacion)}>
                      {igvCorto(p.tipoAfectacion) ?? nombreAfectacion(p.tipoAfectacion)}
                    </span>
                  </td>

                  {/* El código SUNAT con su nombre debajo: así se ve de un
                      vistazo si «50161509» de verdad es azúcar. */}
                  <td>
                    {p.codigoSunat ? (
                      <>
                        <div className="mono">{p.codigoSunat}</div>
                        <div className="secundario">
                          {p.codigoSunatNombre ?? 'No está en la lista de SUNAT'}
                        </div>
                      </>
                    ) : (
                      <span className="sin-codigo">—</span>
                    )}
                  </td>

                  <td className="derecha">
                    {/* Cuatro decimales, que es lo que se guarda y lo que viaja
                        al comprobante. Redondear a dos aquí haría que la
                        pantalla y la factura dijeran cosas distintas. */}
                    {/* 15 nov: S/ y de 2 a 4 decimales: los que tiene de verdad (se
                        guardan 4; nunca se redondea por debajo de lo guardado). */}
                    <div className="principal lst-precio">S/ {precio.format(p.precioUnitario)}</div>
                    <div className="secundario">{p.incluyeIgv ? 'con IGV' : 'sin IGV'}</div>
                  </td>

                  <td className="acciones">
                    <Si puede={Permisos.Facturacion.ProductosGestionar}>
                      {p.activo ? (
                        <>
                          <Boton
                            estilo="plano"
                            onClick={() => setEditando(p)}
                            disabled={!catalogos}
                          >
                            Editar
                          </Boton>
                          <Boton estilo="plano" onClick={() => void desactivar(p)}>
                            Desactivar
                          </Boton>
                        </>
                      ) : (
                        <Boton estilo="plano" onClick={() => void reactivar(p)}>
                          Reactivar
                        </Boton>
                      )}
                    </Si>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="relleno">
            <Vacio>
              {q || unidad || afectacion || categoria || stock || estado !== 'activos'
                ? 'Ningún producto cuadra con esos filtros.'
                : 'Todavía no tienes productos. Crea el primero para poder facturar.'}
            </Vacio>
          </div>
        )}
      </div>

      </div>

      <Paginacion total={total} pagina={pagina} porPagina={porPagina}
                  onCambiar={setPagina} onPorPagina={n => { setPorPagina(n); setPagina(1) }} />

      {confirmacion}

      {creando && catalogos && (
        <DialogoProducto
          catalogos={catalogos}
          onCerrar={() => setCreando(false)}
          onGuardado={m => { setCreando(false); mensaje.bien(m); void cargar() }}
        />
      )}

      {editando && catalogos && (
        <DialogoProducto
          producto={editando}
          catalogos={catalogos}
          onCerrar={() => setEditando(undefined)}
          onGuardado={m => { setEditando(undefined); mensaje.bien(m); void cargar() }}
        />
      )}
    </>
  )
}