'use client'

import React from 'react'
import { Measure, MeasureSlot, MeasureDivision } from '@/types/measure'
import {
  inferMeasureDivision,
  ensureMeasureSlots,
  getDivisionBracket,
  getMetricPulseGroups
} from '@/lib/rhythm-utils'
import { getBeatsPerMeasure, getCadenceDisplayLabels } from '@/lib/measure-utils'
import { Copy, Trash2, X, GripVertical } from 'lucide-react'
import { cn } from '@/lib/utils'

export type CadenceWrapType = 'none' | 'both' | 'mobile-only'

export interface CadenceBracketInfo {
  role?: 'single' | 'start' | 'end'
  type?: 'single' | 'start' | 'end'
  label?: string
  shortLabel?: string
  startPercent?: number
  endPercent?: number
  wrapType?: CadenceWrapType
  pairedMeasureId?: string
  isLastInRowDesktop?: boolean
  isLastInRowMobile?: boolean
}

export interface MeasureCellProps {
  measure: Measure
  timeSignature?: string
  beatsPerMeasure?: number
  currentKey?: string
  viewMode?: 'stage' | 'wide'
  isSelected?: boolean
  isSelectedForBatch?: boolean
  isEditing?: boolean
  isActive?: boolean
  isPlaying?: boolean
  currentBeatIndex?: number | null
  measureDurationMs?: number
  currentRepeat?: number
  totalRepeats?: number
  nextSectionName?: string | null
  prevMeasure?: Measure | null
  cadenceBracket?: CadenceBracketInfo | null
  onClick?: () => void
  onDuplicate?: (measureId: string) => void
  onRemove?: (measureId: string) => void
  onRemoveCadence?: (measureId: string) => void
  dragHandleProps?: Record<string, any>
  isDragging?: boolean
  sectionRepeatStart?: boolean
  sectionRepeatEnd?: number
  onToggleSelect?: (measureId: string, event?: React.MouseEvent) => void
}

const getDividedChordFontClass = (chordName: string): string => {
  if (chordName.length >= 6) {
    return 'text-[10.5px] sm:text-xs tracking-tighter'
  }
  if (chordName.length >= 4) {
    return 'text-xs sm:text-sm tracking-tight'
  }
  return 'text-sm sm:text-base tracking-tight'
}

export function MeasureCell({
  measure,
  timeSignature,
  beatsPerMeasure = 4,
  currentKey = 'C',
  viewMode = 'stage',
  isSelected = false,
  isSelectedForBatch = false,
  isEditing = false,
  isActive = false,
  isPlaying = false,
  currentBeatIndex = null,
  measureDurationMs = 3333,
  currentRepeat = 1,
  totalRepeats = 1,
  nextSectionName,
  prevMeasure,
  cadenceBracket,
  onClick,
  onToggleSelect,
  onDuplicate,
  onRemove,
  onRemoveCadence,
  dragHandleProps,
  isDragging = false,
  sectionRepeatStart = false,
  sectionRepeatEnd,
}: MeasureCellProps) {
  const effectiveTimeSig = measure.timeSignature || timeSignature || (beatsPerMeasure ? `${beatsPerMeasure}/4` : '4/4')
  const actualBeats = getBeatsPerMeasure(effectiveTimeSig)
  const pulseGroups = getMetricPulseGroups(effectiveTimeSig)
  const division = inferMeasureDivision(measure)
  const slots = ensureMeasureSlots(measure, effectiveTimeSig)
  const divisionBracket = getDivisionBracket(division)

  const halfCount = Math.max(1, Math.ceil(actualBeats / 2))
  const firstHalfBeats = Array.from({ length: halfCount }, (_, i) => i + 1)
  const secondHalfBeats = Array.from({ length: Math.max(1, actualBeats - halfCount) }, (_, i) => halfCount + i + 1)

  const isFirstHalfActive = isActive && isPlaying && currentBeatIndex !== null && currentBeatIndex !== undefined && currentBeatIndex < halfCount
  const isSecondHalfActive = isActive && isPlaying && currentBeatIndex !== null && currentBeatIndex !== undefined && currentBeatIndex >= halfCount

  // Acorde principal del compás para la vista completa (división 'whole')
  const primaryChord =
    slots.find((s) => s.chord && s.chord !== '%')?.chord ||
    slots[0]?.chord ||
    measure.beats?.find((b) => b.chord)?.chord ||
    ''

  // Corchete de Cadencia Armónica: SÓLO si fue configurada manualmente
  const effectiveBracket: CadenceBracketInfo | null =
    cadenceBracket ||
    (measure.cadence || measure.cadenceLabel
      ? {
        role: (measure.cadenceRole as 'single' | 'start' | 'end') || 'single',
        label: measure.cadenceRole === 'start' ? undefined : (measure.cadenceLabel || measure.cadence),
        startPercent: 50,
        endPercent: 25,
        wrapType: 'none',
      }
      : null)

  const bracketRole = effectiveBracket?.role || effectiveBracket?.type || 'single'
  const startPercent = effectiveBracket?.startPercent ?? 50
  const endPercent = effectiveBracket?.endPercent ?? 25
  const wrapType = effectiveBracket?.wrapType ?? 'none'
  const isLastInRowDesktop = effectiveBracket?.isLastInRowDesktop ?? false
  const isLastInRowMobile = effectiveBracket?.isLastInRowMobile ?? false

  const rawLabel = effectiveBracket?.label || (measure.cadenceRole === 'start' ? undefined : (measure.cadenceLabel || measure.cadence))
  const { full: parsedFull, short: parsedShort } = getCadenceDisplayLabels(measure.cadence, rawLabel)
  const fullLabel = effectiveBracket?.label || parsedFull
  const shortLabel = effectiveBracket?.shortLabel || parsedShort

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (e.shiftKey && onToggleSelect) {
      onToggleSelect(measure.id, e)
      return
    }
    onClick?.()
  }

  return (
    <div
      id={`measure-${measure.id}`}
      data-measure-id={measure.id}
      data-measure-number={measure.measureNumber}
      onClick={handleClick}
      className={cn(
        'group relative flex flex-col justify-between select-none overflow-visible transition-all duration-150',
        viewMode === 'wide'
          ? 'rounded-xl border min-h-[68px] py-1.5 px-2.5 scroll-mt-24'
          : 'rounded-lg border py-1 px-1 scroll-mt-20',
        isActive && isPlaying
          ? 'border-amber-400 bg-amber-50/90 dark:bg-amber-950/50 ring-2 ring-amber-400 shadow-[0_0_15px_rgba(251,191,36,0.35)] scale-[1.02] z-10'
          : isSelectedForBatch
            ? 'border-purple-500 bg-purple-50/70 dark:bg-purple-950/50 ring-2 ring-purple-500/60 shadow-md'
            : isSelected && isEditing
              ? 'border-primary-500 bg-primary-50/50 dark:bg-primary-950/40 ring-2 ring-primary-500/40 shadow-md'
              : 'border-slate-300 dark:border-slate-700/80 bg-white dark:bg-slate-900/90 hover:border-slate-400 dark:hover:border-slate-600 shadow-xs',
        (measure.repeatStart || sectionRepeatStart) && (viewMode === 'wide' ? 'border-l-[5px] border-l-purple-600 dark:border-l-purple-500' : 'border-l-[4px] border-l-purple-600 dark:border-l-purple-500'),
        (measure.repeatEnd || !!sectionRepeatEnd) && (viewMode === 'wide' ? 'border-r-[5px] border-r-purple-600 dark:border-r-purple-500' : 'border-r-[4px] border-r-purple-600 dark:border-r-purple-500'),
        onClick && 'cursor-pointer active:scale-[0.98]',
        isEditing && 'hover:shadow-md',
        isDragging && 'opacity-40 border-dashed border-purple-400 dark:border-purple-500'
      )}
    >
      {/* 0. Corchete Flotante Superior de Cadencia Armónica (Renderizado Geométrico Preciso y Delimitado) */}
      {effectiveBracket && (
        <>
          {/* Caso 1: Compás individual (Semicadencia o cadencia en un solo compás) */}
          {bracketRole === 'single' && (
            <div
              className={cn(
                'absolute -top-6 sm:-top-6.5 pointer-events-none z-20 h-2.5 sm:h-3 border-t-2 border-l-2 border-r-2 border-purple-500/80 dark:border-purple-400/80 rounded-t-sm',
                isLastInRowDesktop && 'right-0 max-w-full'
              )}
              style={{
                left: `${startPercent}%`,
                right: isLastInRowDesktop ? 0 : `${100 - endPercent}%`,
              }}
            >
              {shortLabel && (
                <div
                  className={cn(
                    'absolute bottom-full mb-1 z-30 pointer-events-auto inline-flex items-center gap-1.5 whitespace-nowrap w-max px-2 py-0.5 rounded text-xs font-semibold text-purple-700 dark:text-purple-300 bg-white dark:bg-slate-900 shadow-sm border border-purple-200 dark:border-purple-800 select-none',
                    isLastInRowDesktop || isLastInRowMobile
                      ? 'right-2 left-auto translate-x-0'
                      : 'left-1/2 -translate-x-1/2'
                  )}
                  title={fullLabel}
                >
                  <span>{shortLabel}</span>
                  {onRemoveCadence && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onRemoveCadence(measure.id)
                      }}
                      className="p-0.5 rounded-full text-purple-400 hover:text-red-500 hover:bg-purple-50 dark:hover:bg-purple-950/50 transition-colors flex items-center justify-center shrink-0"
                      title="Quitar cadencia"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Caso 2: Compás de origen (Tensión: inicia en startPercent y se proyecta a la derecha) */}
          {bracketRole === 'start' && (
            <>
              {/* 2A: Misma fila en mobile y desktop (wrapType === 'none') -> Compás intermedio (ej. Compás 1 a 2) */}
              {wrapType === 'none' && (
                <div
                  className="absolute -top-6 sm:-top-6.5 -right-[5px] sm:-right-[7px] pointer-events-none z-20 h-2.5 sm:h-3 border-t-2 border-l-2 border-purple-500/80 dark:border-purple-400/80 rounded-tl-sm"
                  style={{ left: `${startPercent}%` }}
                >
                  {shortLabel && (
                    <div
                      className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 z-30 pointer-events-auto inline-flex items-center gap-1.5 whitespace-nowrap w-max px-2 py-0.5 rounded text-xs font-semibold text-purple-700 dark:text-purple-300 bg-white dark:bg-slate-900 shadow-sm border border-purple-200 dark:border-purple-800 select-none"
                      title={fullLabel}
                    >
                      <span>{shortLabel}</span>
                      {onRemoveCadence && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            onRemoveCadence(measure.id)
                          }}
                          className="p-0.5 rounded-full text-purple-400 hover:text-red-500 hover:bg-purple-50 dark:hover:bg-purple-950/50 transition-colors flex items-center justify-center shrink-0"
                          title="Quitar cadencia"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* 2B: Salto de renglón en ambos (wrapType === 'both') -> Último compás de fila (ej. Compás 4) */}
              {wrapType === 'both' && (
                <div
                  className="absolute -top-6 sm:-top-6.5 right-0 pointer-events-none z-20 h-2.5 sm:h-3 border-t-2 border-l-2 border-purple-500/80 dark:border-purple-400/80 rounded-tl-sm max-w-full"
                  style={{ left: `${startPercent}%` }}
                >
                  <span className="absolute -top-2 right-0.5 text-[10px] sm:text-[11px] font-bold text-purple-500/80 select-none leading-none">
                    →
                  </span>
                  {shortLabel && (
                    <div
                      className="absolute bottom-full mb-1 right-2 left-auto translate-x-0 z-30 pointer-events-auto inline-flex items-center gap-1.5 whitespace-nowrap w-max px-2 py-0.5 rounded text-xs font-semibold text-purple-700 dark:text-purple-300 bg-white dark:bg-slate-900 shadow-sm border border-purple-200 dark:border-purple-800 select-none"
                      title={fullLabel}
                    >
                      <span>{shortLabel}</span>
                      {onRemoveCadence && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            onRemoveCadence(measure.id)
                          }}
                          className="p-0.5 rounded-full text-purple-400 hover:text-red-500 hover:bg-purple-50 dark:hover:bg-purple-950/50 transition-colors flex items-center justify-center shrink-0"
                          title="Quitar cadencia"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* 2C: Salto en móvil, misma fila en desktop (wrapType === 'mobile-only' -> ej. Compás 2) */}
              {wrapType === 'mobile-only' && (
                <div
                  className="absolute -top-6 sm:-top-6.5 right-0 md:-right-[7px] pointer-events-none z-20 h-2.5 sm:h-3 border-t-2 border-l-2 border-purple-500/80 dark:border-purple-400/80 rounded-tl-sm"
                  style={{ left: `${startPercent}%` }}
                >
                  <span className="block md:hidden absolute -top-2 right-0.5 text-[10px] sm:text-[11px] font-bold text-purple-500/80 select-none leading-none">
                    →
                  </span>
                  {shortLabel && (
                    <div
                      className="absolute bottom-full mb-1 right-2 md:right-auto md:left-1/2 translate-x-0 md:-translate-x-1/2 z-30 pointer-events-auto inline-flex items-center gap-1.5 whitespace-nowrap w-max px-2 py-0.5 rounded text-xs font-semibold text-purple-700 dark:text-purple-300 bg-white dark:bg-slate-900 shadow-sm border border-purple-200 dark:border-purple-800 select-none"
                      title={fullLabel}
                    >
                      <span>{shortLabel}</span>
                      {onRemoveCadence && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            onRemoveCadence(measure.id)
                          }}
                          className="p-0.5 rounded-full text-purple-400 hover:text-red-500 hover:bg-purple-50 dark:hover:bg-purple-950/50 transition-colors flex items-center justify-center shrink-0"
                          title="Quitar cadencia"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {/* Caso 3: Compás de resolución (Llega desde la izquierda y desciende sobre el pulso 1) */}
          {bracketRole === 'end' && (
            <>
              {/* 3A: Misma fila (wrapType === 'none') */}
              {wrapType === 'none' && (
                <div
                  className="absolute -top-6 sm:-top-6.5 -left-[5px] sm:-left-[7px] pointer-events-none z-20 h-2.5 sm:h-3 border-t-2 border-r-2 border-purple-500/80 dark:border-purple-400/80 rounded-tr-sm"
                  style={{ right: `${100 - endPercent}%` }}
                />
              )}

              {/* 3B: Salto de renglón en ambos (wrapType === 'both') */}
              {wrapType === 'both' && (
                <div
                  className="absolute -top-6 sm:-top-6.5 left-0 pointer-events-none z-20 h-2.5 sm:h-3 border-t-2 border-r-2 border-purple-500/80 dark:border-purple-400/80 rounded-tr-sm"
                  style={{ right: `${100 - endPercent}%` }}
                >
                  <span className="absolute -top-2 -left-1 text-[11px] font-bold text-purple-500/80 select-none leading-none">
                    ←
                  </span>
                </div>
              )}

              {/* 3C: Salto en móvil, misma fila en desktop (wrapType === 'mobile-only') */}
              {wrapType === 'mobile-only' && (
                <div
                  className="absolute -top-6 sm:-top-6.5 left-0 md:-left-[7px] pointer-events-none z-20 h-2.5 sm:h-3 border-t-2 border-r-2 border-purple-500/80 dark:border-purple-400/80 rounded-tr-sm"
                  style={{ right: `${100 - endPercent}%` }}
                >
                  <span className="block md:hidden absolute -top-2 -left-1 text-[11px] font-bold text-purple-500/80 select-none leading-none">
                    ←
                  </span>
                </div>
              )}
            </>
          )}
        </>
      )}

      {/* 1. Cabecera del Compás: Número, Barra de Repetición, Bracket y Casillas */}
      <div className={cn(
        "flex items-center justify-between leading-none shrink-0",
        viewMode === 'wide' ? "text-[11px] mb-1 gap-1" : "text-[9px] mb-0 gap-0.5"
      )}>
        <div className="flex items-center gap-1.5 font-mono shrink-0">
          {/* Checkbox de selección rápida multi-compás (Modo Edición) */}
          {isEditing && onToggleSelect && (
            <input
              type="checkbox"
              checked={isSelectedForBatch}
              onChange={(e) => {
                e.stopPropagation()
                onToggleSelect(measure.id, e.nativeEvent as unknown as React.MouseEvent)
              }}
              onClick={(e) => e.stopPropagation()}
              className="w-3.5 h-3.5 rounded border-slate-300 dark:border-slate-700 text-purple-600 focus:ring-purple-500 cursor-pointer accent-purple-600 transition-all opacity-40 group-hover:opacity-100 checked:opacity-100"
              title="Seleccionar compás para duplicar o eliminar en lote (o Shift + Clic)"
            />
          )}

          <span
            className={cn(
              viewMode === 'wide'
                ? 'text-[10px] leading-none text-slate-400/80 dark:text-slate-500/80 font-semibold'
                : 'text-[9px] leading-none opacity-60 text-slate-500 dark:text-slate-400 font-semibold',
              isSelectedForBatch && 'text-purple-600 dark:text-purple-400 font-black opacity-100'
            )}
          >
            {measure.measureNumber}
          </span>

          {(measure.repeatStart || sectionRepeatStart) && (
            <span
              className={cn(
                "font-extrabold text-purple-600 dark:text-purple-400 tracking-tighter",
                viewMode === 'wide' ? "text-xs" : "text-[10px] leading-none"
              )}
              title="Inicio de repetición |:"
            >
              |:
            </span>
          )}

          {/* Indicador de figura irregular o amalgama */}
          {divisionBracket && (
            <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-black bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-300 dark:border-blue-800">
              {divisionBracket}
            </span>
          )}
        </div>

        {/* Volta, Micro-Badge de Repetición Activa y Cierre de Repetición */}
        <div className="flex items-center gap-1 shrink-0">
          {/* Micro-Badge en el Compás Activo */}
          {isActive && totalRepeats > 1 && (
            currentRepeat === totalRepeats ? (
              <span
                className={cn(
                  "bg-amber-400 text-slate-950 rounded font-black animate-pulse shadow-xs whitespace-nowrap",
                  viewMode === 'wide' ? "text-[10px] px-1.5 py-0.5" : "text-[8.5px] px-1 py-0 leading-tight max-w-[64px] truncate"
                )}
              >
                Última{nextSectionName ? ` → ${nextSectionName}` : ''}
              </span>
            ) : (
              <span
                className={cn(
                  "bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-200 rounded font-mono font-bold shadow-xs whitespace-nowrap",
                  viewMode === 'wide' ? "text-[10px] px-1.5 py-0.5" : "text-[8.5px] px-1 py-0 leading-tight"
                )}
              >
                V.{currentRepeat}/{totalRepeats}
              </span>
            )
          )}

          {measure.volta && (
            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
              {measure.volta}ª
            </span>
          )}

          {(measure.repeatEnd || !!sectionRepeatEnd) && (
            <span
              className={cn(
                "font-extrabold text-purple-600 dark:text-purple-400 tracking-tighter",
                viewMode === 'wide' ? "text-xs" : "text-[10px] leading-none"
              )}
              title="Fin de repetición :|"
            >
              :| {measure.repeatCount ? `x${measure.repeatCount}` : sectionRepeatEnd ? `×${sectionRepeatEnd}` : ''}
            </span>
          )}

          {/* Acciones Rápidas (Modo Edición) */}
          {isEditing && (
            <div className="flex items-center gap-0.5 shrink-0">
              {/* Manija de Agarre / Drag Handle para reordenar con touch-none */}
              {dragHandleProps && (
                <button
                  type="button"
                  {...dragHandleProps}
                  onClick={(e) => e.stopPropagation()}
                  className="cursor-grab active:cursor-grabbing text-slate-400 hover:text-purple-600 dark:hover:text-purple-400 p-1 rounded touch-none transition-colors"
                  title="Arrastrar para reordenar compás"
                  aria-label="Arrastrar para reordenar compás"
                >
                  <GripVertical className="w-3.5 h-3.5" />
                </button>
              )}

              {onDuplicate && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onDuplicate(measure.id)
                  }}
                  className="p-1 rounded text-slate-400 hover:text-primary-600 dark:hover:text-primary-400 transition-colors hidden sm:block group-hover:block"
                  title="Duplicar compás"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              )}
              {onRemove && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onRemove(measure.id)
                  }}
                  className="p-1 rounded text-slate-400 hover:text-red-500 dark:hover:text-red-400 transition-colors hidden sm:block group-hover:block"
                  title="Eliminar compás"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 2. Cuerpo Armónico y Rítmico */}
      {viewMode !== 'wide' ? (
        /* VISTA ESCENARIO (ULTRA-COMPACTA) */
        <div className="flex-1 flex flex-col justify-center min-w-0">
          {division === 'half' || (slots.length === 2 && slots[0]?.chord && slots[1]?.chord) ? (
            /* Compás Dividido (2 Acordes lado a lado con división y barras /) - Sin truncate agresivo y con font dinámico */
            <div className="grid grid-cols-2 divide-x divide-slate-300 dark:divide-slate-700/80 items-center text-center w-full">
              <div className={cn(
                "flex flex-col items-center justify-center px-0.5 min-w-0 transition-colors rounded",
                isFirstHalfActive && "bg-amber-200/50 dark:bg-amber-900/40"
              )}>
                <span
                  className={cn(
                    "font-mono font-extrabold whitespace-nowrap leading-none my-0.5 transition-colors",
                    isFirstHalfActive
                      ? "text-amber-900 dark:text-amber-200"
                      : "text-slate-900 dark:text-white",
                    getDividedChordFontClass(slots[0]?.chord || '/')
                  )}
                  title={slots[0]?.chord || '/'}
                >
                  {slots[0]?.chord || '/'}
                </span>
                <span className="text-[9px] font-mono tracking-widest leading-none flex items-center justify-center gap-1">
                  {firstHalfBeats.map((beatNum) => {
                    const isBeatActive = isActive && isPlaying && currentBeatIndex === beatNum - 1
                    return (
                      <span
                        key={beatNum}
                        className={cn(
                          "transition-transform",
                          isBeatActive
                            ? "opacity-100 text-amber-600 dark:text-amber-400 font-black scale-125"
                            : "opacity-60 text-slate-500 dark:text-slate-400"
                        )}
                      >
                        /
                      </span>
                    )
                  })}
                </span>
              </div>
              <div className={cn(
                "flex flex-col items-center justify-center px-0.5 min-w-0 transition-colors rounded",
                isSecondHalfActive && "bg-amber-200/50 dark:bg-amber-900/40"
              )}>
                <span
                  className={cn(
                    "font-mono font-extrabold whitespace-nowrap leading-none my-0.5 transition-colors",
                    isSecondHalfActive
                      ? "text-amber-900 dark:text-amber-200"
                      : "text-slate-900 dark:text-white",
                    getDividedChordFontClass(slots[1]?.chord || '/')
                  )}
                  title={slots[1]?.chord || '/'}
                >
                  {slots[1]?.chord || '/'}
                </span>
                <span className="text-[9px] font-mono tracking-widest leading-none flex items-center justify-center gap-1">
                  {secondHalfBeats.map((beatNum) => {
                    const isBeatActive = isActive && isPlaying && currentBeatIndex === beatNum - 1
                    return (
                      <span
                        key={beatNum}
                        className={cn(
                          "transition-transform",
                          isBeatActive
                            ? "opacity-100 text-amber-600 dark:text-amber-400 font-black scale-125"
                            : "opacity-60 text-slate-500 dark:text-slate-400"
                        )}
                      >
                        /
                      </span>
                    )
                  })}
                </span>
              </div>
            </div>
          ) : slots.length >= 3 && slots.some((s) => s.chord) ? (
            /* Compás con 3 o más acordes */
            <div className={cn("grid gap-0.5 w-full items-center text-center", slots.length === 3 ? "grid-cols-3" : "grid-cols-4")}>
              {slots.slice(0, 4).map((s, idx) => {
                const chordStr = s.chord || '/'
                const isBeatActive = isActive && isPlaying && currentBeatIndex === idx
                return (
                  <div
                    key={idx}
                    className={cn(
                      "flex flex-col items-center justify-center px-0.5 min-w-0 transition-colors rounded",
                      isBeatActive && "bg-amber-200/50 dark:bg-amber-900/40"
                    )}
                  >
                    <span
                      className={cn(
                        "font-mono font-extrabold whitespace-nowrap leading-none my-0.5 transition-colors",
                        isBeatActive
                          ? "text-amber-900 dark:text-amber-200"
                          : "text-slate-900 dark:text-white",
                        chordStr.length >= 6
                          ? "text-[9px] sm:text-[10.5px] tracking-tighter"
                          : chordStr.length >= 4
                          ? "text-[10.5px] sm:text-xs tracking-tight"
                          : "text-xs sm:text-sm"
                      )}
                      title={chordStr}
                    >
                      {chordStr}
                    </span>
                    <span
                      className={cn(
                        "text-[9px] font-mono leading-none transition-transform",
                        isBeatActive
                          ? "opacity-100 text-amber-600 dark:text-amber-400 font-black scale-125"
                          : "opacity-60 text-slate-500 dark:text-slate-400"
                      )}
                    >
                      /
                    </span>
                  </div>
                )
              })}
            </div>
          ) : (
            /* 1 Acorde o Compás Vacío: Acorde dominante centrado con marcas de pulso definidas debajo */
            <div className="flex flex-col items-center justify-center min-w-0">
              {primaryChord ? (
                <>
                  <span
                    className={cn(
                      "font-mono font-extrabold tracking-tight leading-none my-0.5 transition-colors whitespace-nowrap",
                      isActive && isPlaying
                        ? "text-amber-900 dark:text-amber-200"
                        : "text-slate-900 dark:text-white",
                      primaryChord.length <= 4
                        ? "text-[15px] sm:text-lg"
                        : primaryChord.length <= 6
                          ? "text-[13.5px] sm:text-base"
                          : "text-xs sm:text-sm tracking-tighter"
                    )}
                    title={primaryChord}
                  >
                    {primaryChord}
                  </span>
                  <div className="flex items-center justify-center gap-1 text-[9.5px] font-mono tracking-widest font-bold leading-none">
                    {Array.from({ length: actualBeats }).map((_, bIdx) => {
                      const isBeatActive = isActive && isPlaying && currentBeatIndex === bIdx
                      return (
                        <span
                          key={bIdx}
                          className={cn(
                            "transition-transform",
                            isBeatActive
                              ? "opacity-100 text-amber-600 dark:text-amber-400 font-black scale-125"
                              : "opacity-60 text-slate-500 dark:text-slate-400"
                          )}
                        >
                          /
                        </span>
                      )
                    })}
                  </div>
                </>
              ) : (
                <div className="flex items-center justify-center gap-1 text-[9.5px] font-mono tracking-widest font-bold leading-none">
                  {Array.from({ length: actualBeats }).map((_, bIdx) => {
                    const isBeatActive = isActive && isPlaying && currentBeatIndex === bIdx
                    return (
                      <span
                        key={bIdx}
                        className={cn(
                          "transition-transform",
                          isBeatActive
                            ? "opacity-100 text-amber-600 dark:text-amber-400 font-black scale-125"
                            : "opacity-60 text-slate-500 dark:text-slate-400"
                        )}
                      >
                        /
                      </span>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* VISTA AMPLIA COMPLETA */
        <div className="flex-1 flex flex-col justify-center py-0.5 min-w-0">
          {division === 'whole' ? (
          /* Caso Redonda / Métrica Completa: Acorde Centrado y Marcas de Pulso Agrupadas */
          <div className="flex flex-col items-center justify-center min-w-0">
            {primaryChord ? (
              <>
                <div className="flex items-center justify-center gap-1 max-w-full">
                  <span
                    className={cn(
                      'font-mono font-bold tracking-tight text-slate-900 dark:text-white leading-none whitespace-nowrap min-w-0 shrink-0',
                      primaryChord.length > 9
                        ? 'text-xs sm:text-base'
                        : primaryChord.length > 6
                          ? 'text-sm sm:text-lg'
                          : 'text-base sm:text-lg'
                    )}
                    title={primaryChord}
                  >
                    {primaryChord}
                  </span>
                  {slots[0]?.accent && (
                    <span className="text-xs font-black text-amber-500 leading-none shrink-0">&gt;</span>
                  )}
                </div>
                {/* Marcas de pulso agrupadas debajo del acorde (ej. / / /   / / /) */}
                <div className="flex items-center justify-center gap-3 text-slate-300 dark:text-slate-600 font-mono text-[11px] font-bold mt-1">
                  {(() => {
                    let beatCounter = 0
                    return pulseGroups.map((group, gIdx) => (
                      <div key={gIdx} className="flex items-center gap-1">
                        {Array.from({ length: group.slashesCount }).map((_, sIdx) => {
                          const bIdx = beatCounter++
                          const isBeatActive = isActive && isPlaying && currentBeatIndex === bIdx
                          return (
                            <span
                              key={sIdx}
                              className={cn(
                                "transition-transform",
                                isBeatActive
                                  ? "text-amber-600 dark:text-amber-400 font-black scale-125"
                                  : "text-slate-300 dark:text-slate-600"
                              )}
                            >
                              /
                            </span>
                          )
                        })}
                      </div>
                    ))
                  })()}
                </div>
              </>
            ) : (
              /* Compás vacío: marcas de pulso agrupadas centradas y visibles */
              <div className="flex items-center justify-center gap-3 text-slate-300 dark:text-slate-600 font-mono text-sm sm:text-base font-black py-1">
                {(() => {
                  let beatCounter = 0
                  return pulseGroups.map((group, gIdx) => (
                    <div key={gIdx} className="flex items-center gap-1">
                      {Array.from({ length: group.slashesCount }).map((_, sIdx) => {
                        const bIdx = beatCounter++
                        const isBeatActive = isActive && isPlaying && currentBeatIndex === bIdx
                        return (
                          <span
                            key={sIdx}
                            className={cn(
                              "transition-transform",
                              isBeatActive
                                ? "text-amber-600 dark:text-amber-400 font-black scale-125"
                                : "text-slate-300 dark:text-slate-600"
                            )}
                          >
                            /
                          </span>
                        )
                      })}
                    </div>
                  ))
                })()}
              </div>
            )}
          </div>
        ) : division === 'half' ? (
          /* Caso Blancas: 2 Mitades con División Central y Notación Rítmica Profesional */
          <div className="grid grid-cols-2 divide-x divide-slate-200 dark:divide-slate-800 text-center items-center py-0.5">
            {/* Primera mitad (Acorde 1, tiempos 1 y 2) */}
            <div className={cn(
              "flex flex-col items-center justify-center px-1 min-w-0 transition-colors rounded",
              isFirstHalfActive && "bg-amber-100/60 dark:bg-amber-900/30 py-0.5"
            )}>
              <div className="flex items-center justify-center gap-0.5 max-w-full">
                <span
                  className={cn(
                    'font-mono leading-none whitespace-nowrap min-w-0 shrink-0 transition-colors',
                    isFirstHalfActive
                      ? 'text-amber-900 dark:text-amber-200 font-black'
                      : slots[0]?.isRest || slots[0]?.chord === '%'
                      ? 'text-rose-500 dark:text-rose-400 font-black'
                      : 'text-slate-900 dark:text-white',
                    (slots[0]?.chord?.length || 0) > 7
                      ? 'text-xs sm:text-sm font-bold'
                      : (slots[0]?.chord?.length || 0) > 4
                        ? 'text-sm sm:text-base font-bold'
                        : 'text-base sm:text-lg font-black'
                  )}
                  title={slots[0]?.chord || '/'}
                >
                  {slots[0]?.chord || '/'}
                </span>
                {slots[0]?.accent && (
                  <span className="text-[10px] font-black text-amber-500 leading-none shrink-0">&gt;</span>
                )}
              </div>
              {/* Notación rítmica estándar: barras / con números 1 y 2 alineados debajo */}
              <div className="flex items-center justify-center gap-3 sm:gap-3.5 font-mono leading-none mt-1">
                {firstHalfBeats.map((beatNum) => {
                  const isBeatActive = isActive && isPlaying && currentBeatIndex === beatNum - 1
                  return (
                    <div key={beatNum} className="flex flex-col items-center justify-center">
                      <span
                        className={cn(
                          "font-black text-xs sm:text-[13px] leading-none transition-transform",
                          isBeatActive
                            ? "text-amber-600 dark:text-amber-400 scale-125"
                            : "text-slate-300 dark:text-slate-600"
                        )}
                      >
                        /
                      </span>
                      <span className="text-[9px] sm:text-[10px] text-slate-400 dark:text-slate-500 font-mono font-bold mt-0.5 leading-none">
                        {beatNum}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Segunda mitad (Acorde 2, tiempos 3 y 4) */}
            <div className={cn(
              "flex flex-col items-center justify-center px-1 min-w-0 transition-colors rounded",
              isSecondHalfActive && "bg-amber-100/60 dark:bg-amber-900/30 py-0.5"
            )}>
              <div className="flex items-center justify-center gap-0.5 max-w-full">
                <span
                  className={cn(
                    'font-mono leading-none whitespace-nowrap min-w-0 shrink-0 transition-colors',
                    isSecondHalfActive
                      ? 'text-amber-900 dark:text-amber-200 font-black'
                      : slots[1]?.isRest || slots[1]?.chord === '%'
                      ? 'text-rose-500 dark:text-rose-400 font-black'
                      : 'text-slate-900 dark:text-white',
                    (slots[1]?.chord?.length || 0) > 7
                      ? 'text-xs sm:text-sm font-bold'
                      : (slots[1]?.chord?.length || 0) > 4
                        ? 'text-sm sm:text-base font-bold'
                        : 'text-base sm:text-lg font-black'
                  )}
                  title={slots[1]?.chord || '/'}
                >
                  {slots[1]?.chord || '/'}
                </span>
                {slots[1]?.accent && (
                  <span className="text-[10px] font-black text-amber-500 leading-none shrink-0">&gt;</span>
                )}
              </div>
              {/* Notación rítmica estándar: barras / con números 3 y 4 alineados debajo */}
              <div className="flex items-center justify-center gap-3 sm:gap-3.5 font-mono leading-none mt-1">
                {secondHalfBeats.map((beatNum) => {
                  const isBeatActive = isActive && isPlaying && currentBeatIndex === beatNum - 1
                  return (
                    <div key={beatNum} className="flex flex-col items-center justify-center">
                      <span
                        className={cn(
                          "font-black text-xs sm:text-[13px] leading-none transition-transform",
                          isBeatActive
                            ? "text-amber-600 dark:text-amber-400 scale-125"
                            : "text-slate-300 dark:text-slate-600"
                        )}
                      >
                        /
                      </span>
                      <span className="text-[9px] sm:text-[10px] text-slate-400 dark:text-slate-500 font-mono font-bold mt-0.5 leading-none">
                        {beatNum}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        ) : division === 'quarter' ? (
          /* Caso Negras / 4 Subdivisiones: dinámico según slots.length */
          <div
            className={cn(
              'grid gap-0.5 sm:gap-1 w-full text-center items-end py-0.5',
              slots.length === 2 && 'grid-cols-2',
              slots.length === 3 && 'grid-cols-3',
              slots.length === 4 && 'grid-cols-4',
              slots.length > 4 && 'grid-cols-4 sm:grid-cols-6'
            )}
          >
            {slots.map((s) => {
              const chordLen = s.chord?.length || 0
              return (
                <div key={s.index} className="flex flex-col items-center justify-between px-0.5 py-0.5 min-w-0">
                  <div className="flex items-center justify-center gap-0.5 max-w-full">
                    <span
                      className={cn(
                        'font-mono text-slate-900 dark:text-white leading-none whitespace-nowrap min-w-0 shrink-0',
                        chordLen > 6
                          ? 'text-[9px] sm:text-[10px] font-bold tracking-tighter'
                          : chordLen > 4
                            ? 'text-[10px] sm:text-xs font-bold tracking-tight'
                            : 'text-xs sm:text-sm font-black'
                      )}
                      title={s.chord || '/'}
                    >
                      {s.chord || '/'}
                    </span>
                    {s.accent && (
                      <span className="text-[8px] sm:text-[9px] font-black text-amber-500 leading-none shrink-0">&gt;</span>
                    )}
                  </div>
                  <span className="text-[9px] font-mono text-slate-400 font-semibold mt-0.5">
                    {s.label}
                  </span>
                </div>
              )
            })}
          </div>
        ) : division === 'eighth' ? (
          /* Caso Corcheas: Tira Horizontal dinámico según slots.length */
          <div className="space-y-0.5">
            <div
              className={cn(
                'grid gap-0.5 w-full text-center items-center py-1 bg-slate-50 dark:bg-slate-950/60 rounded-lg p-1 border border-slate-100 dark:border-slate-800/80',
                slots.length === 4 && 'grid-cols-4',
                slots.length === 6 && 'grid-cols-6',
                slots.length === 8 && 'grid-cols-8',
                slots.length === 12 && 'grid-cols-6 sm:grid-cols-12',
                slots.length > 12 && 'grid-cols-8 sm:grid-cols-16'
              )}
            >
              {slots.map((s) => {
                const isOffbeat = s.label === '&'
                const hasChord = !!s.chord
                const chordLen = s.chord?.length || 0

                return (
                  <div
                    key={s.index}
                    className={cn(
                      'flex flex-col items-center justify-center p-0.5 rounded transition-colors min-w-0',
                      hasChord && 'bg-primary-50 dark:bg-primary-950/80 border border-primary-200 dark:border-primary-800'
                    )}
                  >
                    <div className="flex items-center justify-center gap-0.2">
                      <span
                        className={cn(
                          'font-mono leading-none whitespace-nowrap min-w-0 shrink-0 font-bold',
                          chordLen > 5
                            ? 'text-[8px] sm:text-[9px] tracking-tighter'
                            : chordLen > 3
                              ? 'text-[9px] sm:text-[10px] tracking-tight'
                              : 'text-[10px] sm:text-xs',
                          hasChord
                            ? 'text-primary-700 dark:text-primary-300'
                            : 'text-slate-300 dark:text-slate-700'
                        )}
                      >
                        {s.chord || (isOffbeat ? '·' : '/')}
                      </span>
                      {s.accent && (
                        <span className="text-[7px] sm:text-[8px] font-black text-amber-500 leading-none">&gt;</span>
                      )}
                    </div>
                    <span
                      className={cn(
                        'text-[8px] font-mono mt-0.5',
                        isOffbeat
                          ? 'text-primary-500 font-extrabold'
                          : 'text-slate-400 font-semibold'
                      )}
                    >
                      {s.label}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        ) : division === 'sixteenth' ? (
          /* Caso Semicorcheas: Pulsos agrupados dinámico */
          <div
            className={cn(
              'grid gap-1 w-full text-center items-center py-0.5',
              Math.ceil(slots.length / 4) === 2 && 'grid-cols-2',
              Math.ceil(slots.length / 4) === 3 && 'grid-cols-3',
              Math.ceil(slots.length / 4) >= 4 && 'grid-cols-4'
            )}
          >
            {Array.from({ length: Math.max(1, Math.ceil(slots.length / 4)) }).map((_, bIdx) => {
              const beatSlots = slots.slice(bIdx * 4, (bIdx + 1) * 4)
              const hasChordInBeat = beatSlots.some((s) => !!s.chord)
              return (
                <div
                  key={bIdx}
                  className={cn(
                    'flex flex-col items-center justify-between p-1 rounded-lg border transition-colors min-w-0',
                    hasChordInBeat
                      ? 'border-primary-300 dark:border-primary-800 bg-primary-50/50 dark:bg-primary-950/40'
                      : 'border-slate-100 dark:border-slate-800/60 bg-slate-50/50 dark:bg-slate-950/30'
                  )}
                >
                  <div className="grid grid-cols-4 gap-0.5 w-full">
                    {beatSlots.map((s) => {
                      const isRest = s.isRest || s.chord === '%'
                      return (
                        <div key={s.index} className="flex flex-col items-center justify-center min-w-0">
                          <span
                            className={cn(
                              'font-mono leading-none whitespace-nowrap min-w-0 shrink-0 font-bold text-[8px] sm:text-[9px] tracking-tighter',
                              s.chord
                                ? isRest
                                  ? 'text-rose-500'
                                  : 'text-primary-700 dark:text-primary-300'
                                : 'text-slate-300 dark:text-slate-700'
                            )}
                            title={`${s.label}: ${s.chord || 'sin acorde'}`}
                          >
                            {s.chord || '·'}
                          </span>
                          {s.accent && (
                            <span className="text-[7px] font-black text-amber-500 leading-none">&gt;</span>
                          )}
                          <span
                            className={cn(
                              'text-[7px] font-mono mt-0.5',
                              s.chord ? 'text-primary-600 font-bold' : 'text-slate-400'
                            )}
                          >
                            {s.label}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          /* Casos Irregulares, Amalgamas y Fusas */
          <div className="space-y-0.5">
            <div
              className={cn(
                'grid gap-0.5 w-full text-center items-center py-1 bg-slate-50 dark:bg-slate-950/60 rounded-lg p-1 border border-slate-100 dark:border-slate-800/80',
                slots.length <= 3 && 'grid-cols-3',
                slots.length === 5 && 'grid-cols-5',
                slots.length === 6 && 'grid-cols-6',
                slots.length === 7 && 'grid-cols-7',
                slots.length === 9 && 'grid-cols-9',
                slots.length === 12 && 'grid-cols-6 sm:grid-cols-12',
                slots.length >= 16 && 'grid-cols-8 sm:grid-cols-16'
              )}
            >
              {slots.map((s) => {
                const hasChord = !!s.chord
                const isRest = s.isRest || s.chord === '%'
                const chordLen = s.chord?.length || 0

                return (
                  <div
                    key={s.index}
                    className={cn(
                      'flex flex-col items-center justify-center p-0.5 rounded transition-colors min-w-0',
                      hasChord && 'bg-primary-50 dark:bg-primary-950/80 border border-primary-200 dark:border-primary-800'
                    )}
                  >
                    <div className="flex items-center justify-center gap-0.2">
                      <span
                        className={cn(
                          'font-mono leading-none whitespace-nowrap min-w-0 shrink-0 font-bold',
                          chordLen > 5
                            ? 'text-[8px] sm:text-[9px] tracking-tighter'
                            : chordLen > 3
                              ? 'text-[9px] sm:text-[10px] tracking-tight'
                              : 'text-[10px] sm:text-xs',
                          hasChord
                            ? isRest
                              ? 'text-rose-500 font-bold'
                              : 'text-primary-700 dark:text-primary-300'
                            : 'text-slate-300 dark:text-slate-700'
                        )}
                      >
                        {s.chord || '/'}
                      </span>
                      {s.accent && (
                        <span className="text-[7px] sm:text-[8px] font-black text-amber-500 leading-none">&gt;</span>
                      )}
                    </div>
                    <span className="text-[7px] sm:text-[8px] font-mono text-slate-400 mt-0.5">
                      {s.label}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
      )}

      {/* 3. Letra Guía Rítmica Inferior */}
      {measure.guideLyric && viewMode === 'wide' && (
        <div className="mt-1 pt-1 border-t border-slate-100 dark:border-slate-800/60 shrink-0">
          <p className="text-[10px] text-slate-500 dark:text-slate-400 italic truncate font-serif">
            &quot;{measure.guideLyric}&quot;
          </p>
        </div>
      )}
    </div>
  )
}
