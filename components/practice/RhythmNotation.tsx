import React from 'react'

export type SubdivType =
  | 1
  | 'off-beat'
  | 2
  | 3
  | 4
  | 5
  | 6
  | 'tresillos-semicorchea'
  | 7
  | 8
  | 'galopa-inversa'
  | 'galopa'
  | 'sincopa'
  | 'shuffle'
  | 'saltillo'
  | 'saltillo-invertido'
  | 'dosillos'

interface RhythmNotationProps {
  subdivision: SubdivType
}

export function RhythmNotation({ subdivision }: RhythmNotationProps) {
  // SVG renders for each rhythmic figure
  const renderIcon = () => {
    switch (subdivision) {
      case 1:
        return (
          <svg viewBox="0 0 40 40" className="w-8 h-8 text-current" fill="currentColor">
            {/* Negra: Notehead and stem */}
            <ellipse cx="14" cy="28" rx="4" ry="3" transform="rotate(-20 14 28)" />
            <rect x="17" y="8" width="1.5" height="20" />
          </svg>
        )
      case 'off-beat':
        return (
          <svg viewBox="0 0 60 40" className="w-12 h-8 text-current" fill="currentColor">
            {/* Silencio de corchea */}
            <path d="M12,14 C15,14 18,17 18,20 C18,21.5 17,23 15,23 C14,23 13,22 13,21 C13,19 15,18 16,18 C16.5,18 16.5,17.5 16,17 C15,16 13,16 11,18 L18,28 L17,29 L9,17 C9,15 10,14 12,14 Z" />
            {/* Corchea */}
            <ellipse cx="38" cy="28" rx="4" ry="3" transform="rotate(-20 38 28)" />
            <rect x="41" y="8" width="1.5" height="20" />
            <path d="M42.5,8 C48,10 52,14 52,20 C51,16 48,13 42.5,12 Z" />
          </svg>
        )
      case 2:
        return (
          <svg viewBox="0 0 40 40" className="w-8 h-8 text-current" fill="currentColor">
            {/* Corcheas (2) */}
            <ellipse cx="10" cy="28" rx="4" ry="3" transform="rotate(-20 10 28)" />
            <rect x="13" y="10" width="1.5" height="18" />

            <ellipse cx="30" cy="28" rx="4" ry="3" transform="rotate(-20 30 28)" />
            <rect x="33" y="10" width="1.5" height="18" />

            <rect x="13" y="10" width="21.5" height="3" />
          </svg>
        )
      case 3:
        return (
          <svg viewBox="0 0 50 40" className="w-10 h-8 text-current" fill="currentColor">
            {/* Tresillos (3) */}
            <text x="25" y="8" fontSize="10" textAnchor="middle" fontWeight="bold">3</text>
            <path d="M10,8 L20,8 M30,8 L40,8" stroke="currentColor" strokeWidth="1" />

            <ellipse cx="10" cy="32" rx="3.5" ry="2.5" transform="rotate(-20 10 32)" />
            <rect x="13" y="14" width="1.5" height="18" />

            <ellipse cx="25" cy="32" rx="3.5" ry="2.5" transform="rotate(-20 25 32)" />
            <rect x="28" y="14" width="1.5" height="18" />

            <ellipse cx="40" cy="32" rx="3.5" ry="2.5" transform="rotate(-20 40 32)" />
            <rect x="43" y="14" width="1.5" height="18" />

            <rect x="13" y="14" width="31.5" height="3" />
          </svg>
        )
      case 4:
        return (
          <svg viewBox="0 0 60 40" className="w-12 h-8 text-current" fill="currentColor">
            {/* Semicorcheas (4) */}
            <ellipse cx="10" cy="32" rx="3" ry="2" transform="rotate(-20 10 32)" />
            <rect x="12" y="10" width="1.5" height="22" />

            <ellipse cx="23" cy="32" rx="3" ry="2" transform="rotate(-20 23 32)" />
            <rect x="25" y="10" width="1.5" height="22" />

            <ellipse cx="36" cy="32" rx="3" ry="2" transform="rotate(-20 36 32)" />
            <rect x="38" y="10" width="1.5" height="22" />

            <ellipse cx="49" cy="32" rx="3" ry="2" transform="rotate(-20 49 32)" />
            <rect x="51" y="10" width="1.5" height="22" />

            <rect x="12" y="10" width="40.5" height="3" />
            <rect x="12" y="15" width="40.5" height="3" />
          </svg>
        )
      case 5:
        return (
          <svg viewBox="0 0 72 40" className="w-14 h-8 text-current" fill="currentColor">
            {/* Quintillos (5) */}
            <text x="36.5" y="9" fontSize="10" textAnchor="middle" fontWeight="bold">5</text>
            <path d="M12,9.5 L12,6.5 L30.5,6.5 M42.5,6.5 L61.5,6.5 L61.5,9.5" fill="none" stroke="currentColor" strokeWidth="1" />

            {[10, 22, 34, 46, 58].map((x) => (
              <React.Fragment key={x}>
                <ellipse cx={x} cy="32" rx="2.5" ry="1.8" transform={`rotate(-20 ${x} 32)`} />
                <rect x={x + 2} y="14" width="1.5" height="18" />
              </React.Fragment>
            ))}

            <rect x="12" y="14" width="49.5" height="2.5" />
            <rect x="12" y="18.5" width="49.5" height="2.5" />
          </svg>
        )
      case 6:
        return (
          <svg viewBox="0 0 80 40" className="w-16 h-8 text-current" fill="currentColor">
            {/* Seisillos (6) */}
            <text x="42.5" y="9" fontSize="10" textAnchor="middle" fontWeight="bold">6</text>
            <path d="M12,9.5 L12,6.5 L36.5,6.5 M48.5,6.5 L73.5,6.5 L73.5,9.5" fill="none" stroke="currentColor" strokeWidth="1" />

            {[10, 22, 34, 46, 58, 70].map((x) => (
              <React.Fragment key={x}>
                <ellipse cx={x} cy="32" rx="2.5" ry="1.8" transform={`rotate(-20 ${x} 32)`} />
                <rect x={x + 2} y="14" width="1.5" height="18" />
              </React.Fragment>
            ))}

            <rect x="12" y="14" width="61.5" height="2.5" />
            <rect x="12" y="18.5" width="61.5" height="2.5" />
          </svg>
        )
      case 'tresillos-semicorchea':
        return (
          <svg viewBox="0 0 92 40" className="w-[4.75rem] h-8 text-current" fill="currentColor">
            {/* Tresillos de Semicorchea: 2 grupos de 3 con doble barra (3 + 3) */}
            {/* Primer tresillo (1 - 2 - 3) */}
            <text x="23.75" y="9" fontSize="9.5" textAnchor="middle" fontWeight="bold">3</text>
            <path d="M12,9.5 L12,6.5 L19,6.5 M28.5,6.5 L35.5,6.5 L35.5,9.5" fill="none" stroke="currentColor" strokeWidth="1" />
            {[10, 21, 32].map((x) => (
              <React.Fragment key={x}>
                <ellipse cx={x} cy="32" rx="2.5" ry="1.8" transform={`rotate(-20 ${x} 32)`} />
                <rect x={x + 2} y="14" width="1.5" height="18" />
              </React.Fragment>
            ))}
            <rect x="12" y="14" width="23.5" height="2.5" />
            <rect x="12" y="18.5" width="23.5" height="2.5" />

            {/* Segundo tresillo (4 - 5 - 6) */}
            <text x="67.75" y="9" fontSize="9.5" textAnchor="middle" fontWeight="bold">3</text>
            <path d="M56,9.5 L56,6.5 L63,6.5 M72.5,6.5 L79.5,6.5 L79.5,9.5" fill="none" stroke="currentColor" strokeWidth="1" />
            {[54, 65, 76].map((x) => (
              <React.Fragment key={x}>
                <ellipse cx={x} cy="32" rx="2.5" ry="1.8" transform={`rotate(-20 ${x} 32)`} />
                <rect x={x + 2} y="14" width="1.5" height="18" />
              </React.Fragment>
            ))}
            <rect x="56" y="14" width="23.5" height="2.5" />
            <rect x="56" y="18.5" width="23.5" height="2.5" />
          </svg>
        )
      case 7:
        return (
          <svg viewBox="0 0 92 40" className="w-[4.75rem] h-8 text-current" fill="currentColor">
            {/* Septillos (7) */}
            <text x="45.75" y="9" fontSize="10" textAnchor="middle" fontWeight="bold">7</text>
            <path d="M12,9.5 L12,6.5 L39.5,6.5 M52,6.5 L79.5,6.5 L79.5,9.5" fill="none" stroke="currentColor" strokeWidth="1" />

            {[10, 21, 32, 43, 54, 65, 76].map((x) => (
              <React.Fragment key={x}>
                <ellipse cx={x} cy="32" rx="2.5" ry="1.8" transform={`rotate(-20 ${x} 32)`} />
                <rect x={x + 2} y="14" width="1.5" height="18" />
              </React.Fragment>
            ))}

            <rect x="12" y="14" width="67.5" height="2.5" />
            <rect x="12" y="18.5" width="67.5" height="2.5" />
          </svg>
        )
      case 8:
        return (
          <svg viewBox="0 0 100 40" className="w-20 h-8 text-current" fill="currentColor">
            {/* Fusas (8) */}
            {[10, 21, 32, 43, 54, 65, 76, 87].map((x) => (
              <React.Fragment key={x}>
                <ellipse cx={x} cy="32" rx="2.5" ry="1.8" transform={`rotate(-20 ${x} 32)`} />
                <rect x={x + 2} y="10" width="1.5" height="22" />
              </React.Fragment>
            ))}

            <rect x="12" y="10" width="76.5" height="2" />
            <rect x="12" y="14" width="76.5" height="2" />
            <rect x="12" y="18" width="76.5" height="2" />
          </svg>
        )
      case 'galopa':
        return (
          <svg viewBox="0 0 50 40" className="w-10 h-8 text-current" fill="currentColor">
            {/* Galopa: Corchea + 2 Semicorcheas [0, 0.5, 0.75] (1 · y a) */}
            <ellipse cx="10" cy="32" rx="3.5" ry="2.5" transform="rotate(-20 10 32)" />
            <rect x="13" y="10" width="1.5" height="22" />

            <ellipse cx="26" cy="32" rx="3.5" ry="2.5" transform="rotate(-20 26 32)" />
            <rect x="29" y="10" width="1.5" height="22" />

            <ellipse cx="42" cy="32" rx="3.5" ry="2.5" transform="rotate(-20 42 32)" />
            <rect x="45" y="10" width="1.5" height="22" />

            {/* Barra corchea (toda) */}
            <rect x="13" y="10" width="33.5" height="3" />
            {/* Barra semicorchea (solo las últimas 2) */}
            <rect x="29" y="15" width="17.5" height="3" />
          </svg>
        )
      case 'galopa-inversa':
        return (
          <svg viewBox="0 0 50 40" className="w-10 h-8 text-current" fill="currentColor">
            {/* Galopa Invertida: 2 Semicorcheas + Corchea [0, 0.25, 0.5] (1 e y ·) */}
            <ellipse cx="10" cy="32" rx="3.5" ry="2.5" transform="rotate(-20 10 32)" />
            <rect x="13" y="10" width="1.5" height="22" />

            <ellipse cx="26" cy="32" rx="3.5" ry="2.5" transform="rotate(-20 26 32)" />
            <rect x="29" y="10" width="1.5" height="22" />

            <ellipse cx="42" cy="32" rx="3.5" ry="2.5" transform="rotate(-20 42 32)" />
            <rect x="45" y="10" width="1.5" height="22" />

            {/* Barra corchea (toda) */}
            <rect x="13" y="10" width="33.5" height="3" />
            {/* Barra semicorchea (solo las primeras 2) */}
            <rect x="13" y="15" width="17.5" height="3" />
          </svg>
        )
      case 'sincopa':
        return (
          <svg viewBox="0 0 50 40" className="w-10 h-8 text-current" fill="currentColor">
            {/* Sincopa: Semicorchea + Corchea + Semicorchea */}
            <ellipse cx="10" cy="32" rx="3.5" ry="2.5" transform="rotate(-20 10 32)" />
            <rect x="13" y="10" width="1.5" height="22" />

            <ellipse cx="26" cy="32" rx="3.5" ry="2.5" transform="rotate(-20 26 32)" />
            <rect x="29" y="10" width="1.5" height="22" />

            <ellipse cx="42" cy="32" rx="3.5" ry="2.5" transform="rotate(-20 42 32)" />
            <rect x="45" y="10" width="1.5" height="22" />

            {/* Barra corchea (toda) */}
            <rect x="13" y="10" width="33.5" height="3" />
            {/* Barra semicorchea (primera) */}
            <rect x="13" y="15" width="6" height="3" />
            {/* Barra semicorchea (tercera) */}
            <rect x="39" y="15" width="7.5" height="3" />
          </svg>
        )
      case 'shuffle':
        return (
          <svg viewBox="0 0 54 40" className="w-11 h-8 text-current" fill="currentColor">
            {/* Shuffle / Swing: Tresillo (Negra + Corchea, 1 - _ - 3) */}
            <text x="27" y="9" fontSize="10" textAnchor="middle" fontWeight="bold">3</text>
            <path d="M12,10 L12,6.5 L21.5,6.5 M32.5,6.5 L42,6.5 L42,10" fill="none" stroke="currentColor" strokeWidth="1" />

            {/* Negra (primeros 2/3 del tresillo) */}
            <ellipse cx="14" cy="32" rx="3.5" ry="2.5" transform="rotate(-20 14 32)" />
            <rect x="17" y="14" width="1.5" height="18" />

            {/* Corchea con corchete (último 1/3 del tresillo) */}
            <ellipse cx="36" cy="32" rx="3.5" ry="2.5" transform="rotate(-20 36 32)" />
            <rect x="39" y="14" width="1.5" height="18" />
            <path d="M40.5,14 C45.5,16 48.5,19.5 48.5,24.5 C47.5,21 45,18.5 40.5,17.5 Z" />
          </svg>
        )
      case 'saltillo':
        return (
          <svg viewBox="0 0 52 40" className="w-11 h-8 text-current" fill="currentColor">
            {/* Saltillo: Corchea con puntillo + Semicorchea (3/4 + 1/4) */}
            <ellipse cx="12" cy="32" rx="3.5" ry="2.5" transform="rotate(-20 12 32)" />
            <rect x="15" y="10" width="1.5" height="22" />
            <circle cx="20" cy="31" r="1.8" />

            <ellipse cx="38" cy="32" rx="3.5" ry="2.5" transform="rotate(-20 38 32)" />
            <rect x="41" y="10" width="1.5" height="22" />

            {/* Barra principal de corchea */}
            <rect x="15" y="10" width="27.5" height="3" />
            {/* Barra parcial de semicorchea (derecha) */}
            <rect x="33.5" y="15" width="9" height="3" />
          </svg>
        )
      case 'saltillo-invertido':
        return (
          <svg viewBox="0 0 54 40" className="w-11 h-8 text-current" fill="currentColor">
            {/* Saltillo Invertido: Semicorchea + Corchea con puntillo (1/4 + 3/4) */}
            <ellipse cx="12" cy="32" rx="3.5" ry="2.5" transform="rotate(-20 12 32)" />
            <rect x="15" y="10" width="1.5" height="22" />

            <ellipse cx="36" cy="32" rx="3.5" ry="2.5" transform="rotate(-20 36 32)" />
            <rect x="39" y="10" width="1.5" height="22" />
            <circle cx="44" cy="31" r="1.8" />

            {/* Barra principal de corchea */}
            <rect x="15" y="10" width="25.5" height="3" />
            {/* Barra parcial de semicorchea (izquierda) */}
            <rect x="15" y="15" width="9" height="3" />
          </svg>
        )
      case 'dosillos':
        return (
          <svg viewBox="0 0 48 40" className="w-10 h-8 text-current" fill="currentColor">
            {/* Dosillos: 2 corcheas equidistantes con corchete de dosillo [ 2 ] */}
            <text x="24.75" y="9" fontSize="10" textAnchor="middle" fontWeight="bold">2</text>
            <path d="M12,10 L12,6.5 L19.5,6.5 M30,6.5 L37.5,6.5 L37.5,10" fill="none" stroke="currentColor" strokeWidth="1" />

            <ellipse cx="10" cy="32" rx="3.5" ry="2.5" transform="rotate(-20 10 32)" />
            <rect x="13" y="14" width="1.5" height="18" />

            <ellipse cx="33" cy="32" rx="3.5" ry="2.5" transform="rotate(-20 33 32)" />
            <rect x="36" y="14" width="1.5" height="18" />

            <rect x="13" y="14" width="24.5" height="3" />
          </svg>
        )
      default:
        return null
    }
  }

  return (
    <div className="flex flex-col items-center mb-4">
      <div className="flex items-center justify-center bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-6 py-2 shadow-sm text-gray-800 dark:text-gray-200 min-h-[48px]">
        {renderIcon()}
      </div>
    </div>
  )
}
