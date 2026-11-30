import { useEffect } from 'react'
import { useYo } from '../nucleo/sesion/SesionContexto'

/**
 * e297 — DE QUÉ SUCURSAL SON LOS DATOS (maqueta aprobada el 29 nov).
 *
 * Al lado del título de cada pantalla:
 *   · Con una sucursal elegida arriba: su nombre, en verde.
 *   · Con «Todas»: «Todas las sucursales», en gris.
 *   · En las pantallas que son de toda la empresa (Clientes, Productos,
 *     Sucursales, Mi empresa, Personal): «Toda la empresa». No se bloquea
 *     nada: solo avisa que esa pantalla no cambia con la sucursal.
 *   · Empresa de un solo local: nada, como antes.
 */
export function EtiquetaSucursal({ empresa = false }: { empresa?: boolean }) {
  const { alcance } = useYo()
  if (!alcance || alcance.total <= 1 || alcance.sucursales.length === 0) return null

  if (empresa) {
    return <span className="etq-suc empresa" title="Esta pantalla es la misma para todas tus sucursales">Toda la empresa</span>
  }
  const actual = alcance.sucursales.find(s => s.id === alcance.vista)
  return actual
    ? <span className="etq-suc" title={`Solo lo de ${actual.nombre} (${actual.codigo}). Se cambia arriba, en «Sucursal».`}><Pin />{actual.nombre}</span>
    : <span className="etq-suc todas" title="Lo de todas tus sucursales. Para ver una sola, elígela arriba."><Pin />Todas las sucursales</span>
}

/** « en BELLAVISTA - SUCURSAL1» para los recuadros del resumen; vacío con «Todas» o un solo local. */
export function useEnSucursal(): string {
  const { alcance } = useYo()
  if (!alcance || alcance.total <= 1 || !alcance.vista) return ''
  const s = alcance.sucursales.find(x => x.id === alcance.vista)
  return s ? ` en ${s.nombre}` : ''
}

/**
 * ¿Hay una sucursal elegida arriba? Entonces el filtro «Sucursal» de la página
 * y la columna Sucursal sobran (ya lo decide arriba). Si la página tenía otra
 * elegida en su filtro, se limpia, para que no filtre a escondidas.
 */
export function useSucursalArriba(valorFiltro?: string, limpiar?: (v: string) => void): boolean {
  const { alcance } = useYo()
  const elegida = !!alcance?.vista
  useEffect(() => {
    if (elegida && valorFiltro && limpiar) limpiar('')
  }, [elegida, valorFiltro, limpiar])
  return elegida
}

function Pin() {
  return (
    <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.4"
         strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" />
    </svg>
  )
}