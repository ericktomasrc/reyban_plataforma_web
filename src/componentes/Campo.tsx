import { useId, useState } from 'react'
import type { InputHTMLAttributes, ReactNode } from 'react'

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  etiqueta: string
  pista?: ReactNode

  /** Pone la pista en rojo y marca el campo como inválido para el lector de pantalla. */
  mal?: boolean

  /**
   * Pinta el asterisco de «hace falta».
   *
   * NO ES LO MISMO QUE `required` DE HTML, y por eso son dos cosas: `required`
   * lo comprueba el navegador al enviar, y hay formularios donde la
   * comprobación la hace el back o una función propia porque depende de otro
   * campo. El asterisco tiene que salir igual en los dos casos — si solo
   * apareciera con `required`, la mitad de los campos obligatorios de la
   * aplicación no lo llevarían.
   *
   * El asterisco es decorativo para quien no ve la pantalla: lo que anuncia un
   * lector es el `aria-required`, que se pone aquí mismo.
   */
  obligatorio?: boolean
}

/**
 * Un campo con su etiqueta.
 *
 * `useId` genera un identificador único y estable para enlazar el `label` con
 * el `input`. No es decoración: sin ese enlace, pulsar en la etiqueta no
 * enfoca el campo, y un lector de pantalla lee «cuadro de texto» sin decir de
 * qué.
 */
export function Campo({ etiqueta, pista, mal, obligatorio, ...resto }: Props) {
  const id = useId()
  // e293: toda contraseña lleva su «ojito» para ver lo que se escribió.
  const esClave = resto.type === 'password'
  const [verClave, setVerClave] = useState(false)

  const input = (
    <input
      id={id}
      aria-invalid={mal || undefined}
      aria-required={obligatorio || undefined}
      {...resto}
      type={esClave && verClave ? 'text' : resto.type}
    />
  )

  return (
    <div className="campo">
      <label htmlFor={id}>
        {etiqueta}
        {obligatorio && <Asterisco />}
      </label>
      {esClave ? (
        <div className="campo-clave">
          {input}
          <button type="button" className="ver-clave" aria-controls={id} aria-pressed={verClave}
                  aria-label={verClave ? 'Ocultar la contraseña' : 'Mostrar la contraseña'}
                  title={verClave ? 'Ocultar' : 'Mostrar'}
                  onClick={() => setVerClave(v => !v)}>
            <Ojo tachado={verClave} />
          </button>
        </div>
      ) : input}
      {pista && <span className={mal ? 'pista mal' : 'pista'}>{pista}</span>}
    </div>
  )
}


/**
 * El asterisco de los campos que hacen falta.
 *
 * SUELTO Y EXPORTADO porque la mitad de los campos de la aplicación no son un
 * <Campo>: los desplegables se escriben a mano con su propio <label>, y sin
 * esto llevarían un asterisco escrito a pelo que el día que cambie el color se
 * queda distinto del resto.
 *
 * `aria-hidden` porque para quien no ve la pantalla lo dice el
 * `aria-required` del control, y oír «asterisco» después de cada etiqueta es
 * ruido.
 */
export function Asterisco() {
  return <span className="obligatorio" aria-hidden="true" title="Hace falta"> *</span>
}

/** El «ojito» de las contraseñas; tachado cuando ya se está viendo. */
function Ojo({ tachado }: { tachado: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
         strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
      {tachado && <path d="M4 4l16 16" />}
    </svg>
  )
}