'use client'

import { Fragment, useState, useEffect, useRef } from 'react'
import { Play, Square, Plus, Minus, Volume2, VolumeX, RefreshCw, Music, RotateCcw } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '@/lib/utils'
import { RhythmNotation, type SubdivType } from './RhythmNotation'

// Types for metronome configuration
type SoundProfile = 'woodblock' | 'sine' | 'cowbell'
type ClickLevel = 'downbeat' | 'beat' | 'micro-accent' | 'subdivision'

const NUMERATORS = [2, 3, 4, 5, 6, 7, 9, 12]
const DENOMINATORS = [4, 8, 16]

const REGULAR_SUBDIVISIONS: ReadonlyArray<{ label: string; value: SubdivType }> = [
  { label: 'Negras', value: 1 },
  { label: 'Off-beat', value: 'off-beat' },
  { label: 'Corcheas', value: 2 },
  { label: 'Tresillos', value: 3 },
  { label: 'Semicorch.', value: 4 },
  { label: 'Quintillos', value: 5 },
  { label: 'Seisillos', value: 6 },
  { label: 'Tresillos de Semicorch.', value: 'tresillos-semicorchea' },
  { label: 'Septillos', value: 7 },
  { label: 'Fusas', value: 8 },
]

const PATTERN_SUBDIVISIONS: ReadonlyArray<{ label: string; value: SubdivType }> = [
  { label: 'Galopa', value: 'galopa' },
  { label: 'Galopa Invertida', value: 'galopa-inversa' },
  { label: 'Síncopa', value: 'sincopa' },
  { label: 'Shuffle / Swing', value: 'shuffle' },
  { label: 'Saltillo', value: 'saltillo' },
  { label: 'Saltillo Invertido', value: 'saltillo-invertido' },
  { label: 'Dosillos', value: 'dosillos' },
]

interface RhythmSpec {
  offsets: readonly number[]        // Fracciones exactas dentro del pulso (0.0 a < 1.0)
  active: readonly boolean[]        // Indica si dispara clic de audio en ese instante
  labels: readonly string[]         // Sílabas/números exactos de lectura rítmica
  useBeatNumberOnFirstSlot: boolean // Reemplaza labels[0] con beatNum (1, 2, 3, 4...)
  groupDividerIndex?: number        // Índice antes del cual dibujar separador visual (ej. 3 en 3+3, 4 en 4+4)
}

const RHYTHM_SPECS: Record<SubdivType, RhythmSpec> = {
  // --- REGULARES ---
  1: {
    offsets: [0],
    active: [true],
    labels: ['1'],
    useBeatNumberOnFirstSlot: true,
  },
  'off-beat': {
    offsets: [0, 0.5],
    active: [false, true],
    labels: ['·', 'y'],
    useBeatNumberOnFirstSlot: false,
  },
  2: {
    offsets: [0, 0.5],
    active: [true, true],
    labels: ['1', 'y'],
    useBeatNumberOnFirstSlot: true,
  },
  3: {
    offsets: [0, 1 / 3, 2 / 3],
    active: [true, true, true],
    labels: ['1', 'y', 'a'],
    useBeatNumberOnFirstSlot: true,
  },
  4: {
    offsets: [0, 0.25, 0.5, 0.75],
    active: [true, true, true, true],
    labels: ['1', 'e', 'y', 'a'],
    useBeatNumberOnFirstSlot: true,
  },
  5: {
    offsets: [0, 0.2, 0.4, 0.6, 0.8],
    active: [true, true, true, true, true],
    labels: ['1', '2', '3', '4', '5'],
    useBeatNumberOnFirstSlot: false,
  },
  6: {
    offsets: [0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6],
    active: [true, true, true, true, true, true],
    labels: ['1', '2', '3', '4', '5', '6'],
    useBeatNumberOnFirstSlot: false,
  },
  'tresillos-semicorchea': {
    offsets: [0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6],
    active: [true, true, true, true, true, true],
    labels: ['1', 'y', 'a', '2', 'y', 'a'],
    useBeatNumberOnFirstSlot: false,
    groupDividerIndex: 3,
  },
  7: {
    offsets: [0, 1 / 7, 2 / 7, 3 / 7, 4 / 7, 5 / 7, 6 / 7],
    active: [true, true, true, true, true, true, true],
    labels: ['1', '2', '3', '4', '5', '6', '7'],
    useBeatNumberOnFirstSlot: false,
  },
  8: {
    offsets: [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875],
    active: [true, true, true, true, true, true, true, true],
    labels: ['1', 'e', 'y', 'a', '2', 'e', 'y', 'a'],
    useBeatNumberOnFirstSlot: false,
    groupDividerIndex: 4,
  },

  // --- PATRONES / IRREGULARES ---
  // Galopa (Corchea + 2 Semicorcheas): offsets activos [0, 0.5, 0.75]
  'galopa': {
    offsets: [0, 0.25, 0.5, 0.75],
    active: [true, false, true, true],
    labels: ['1', '·', 'y', 'a'],
    useBeatNumberOnFirstSlot: true,
  },
  // Galopa Invertida (2 Semicorcheas + Corchea): offsets activos [0, 0.25, 0.5]
  'galopa-inversa': {
    offsets: [0, 0.25, 0.5, 0.75],
    active: [true, true, true, false],
    labels: ['1', 'e', 'y', '·'],
    useBeatNumberOnFirstSlot: true,
  },
  // Síncopa (Semicorchea + Corchea + Semicorchea): offsets activos [0, 0.25, 0.75]
  'sincopa': {
    offsets: [0, 0.25, 0.5, 0.75],
    active: [true, true, false, true],
    labels: ['1', 'e', '·', 'a'],
    useBeatNumberOnFirstSlot: true,
  },
  // Shuffle / Swing (Tresillo con silencio en el medio): offsets activos [0, 2/3]
  'shuffle': {
    offsets: [0, 1 / 3, 2 / 3],
    active: [true, false, true],
    labels: ['1', '·', 'a'],
    useBeatNumberOnFirstSlot: true,
  },
  // Saltillo (Corchea con puntillo + Semicorchea): offsets activos [0, 0.75]
  'saltillo': {
    offsets: [0, 0.25, 0.5, 0.75],
    active: [true, false, false, true],
    labels: ['1', '·', '·', 'a'],
    useBeatNumberOnFirstSlot: true,
  },
  // Saltillo Invertido (Semicorchea + Corchea con puntillo): offsets activos [0, 0.25]
  'saltillo-invertido': {
    offsets: [0, 0.25, 0.5, 0.75],
    active: [true, true, false, false],
    labels: ['1', 'e', '·', '·'],
    useBeatNumberOnFirstSlot: true,
  },
  // Dosillos (2 notas equidistantes por pulso): offsets activos [0, 0.5]
  'dosillos': {
    offsets: [0, 0.5],
    active: [true, true],
    labels: ['1', 'y'],
    useBeatNumberOnFirstSlot: true,
  },
}

function getTicksPerBeat(sub: SubdivType): number {
  return RHYTHM_SPECS[sub].offsets.length
}

function isSubdivisionSilenced(sub: SubdivType, subIndex: number): boolean {
  return !RHYTHM_SPECS[sub].active[subIndex]
}

function getSlotLabel(sub: SubdivType, beatIdx: number, subIdx: number): string {
  const spec = RHYTHM_SPECS[sub]
  if (subIdx === 0 && spec.useBeatNumberOnFirstSlot) {
    return String(beatIdx + 1)
  }
  return spec.labels[subIdx] ?? ''
}

function getClickLevel(sub: SubdivType, beatInMeasure: number, subIndex: number): ClickLevel {
  // Golpe 0 (offset === 0.0): siempre marca el pulso real del compás ('downbeat' en tiempo 1, 'beat' en los demás)
  if (subIndex === 0) {
    return beatInMeasure === 0 ? 'downbeat' : 'beat'
  }

  // Seisillos (6): agrupación única de 6 subdivisiones parejas (1 - 2 - 3 - 4 - 5 - 6), SIN sub-acento en índice 3
  if (sub === 6) {
    return 'subdivision'
  }

  // Tresillos de Semicorch. ('tresillos-semicorchea'): 2 grupos de 3 (1 - 2 - 3 | [4] - 5 - 6), sub-acento medio en índice 3
  if (sub === 'tresillos-semicorchea') {
    return subIndex === 3 ? 'micro-accent' : 'subdivision'
  }

  if (sub === 8 && subIndex === 4) {
    return 'micro-accent'
  }

  return 'subdivision'
}

// ----------------------------------------------------------------------
// 1. UI Subcomponents
// ----------------------------------------------------------------------

function MetronomeCounter({ 
  totalClicks, 
  totalMeasures, 
  onReset 
}: { 
  totalClicks: number
  totalMeasures: number
  onReset: () => void 
}) {
  return (
    <div className="flex items-center justify-between bg-white dark:bg-gray-800/80 p-5 rounded-2xl border border-gray-200 dark:border-gray-700/80 mb-8 shadow-sm">
      <div className="flex gap-8 items-center">
        <div className="flex flex-col">
          <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-1">Clicks Totales</span>
          <span className="text-3xl font-black text-gray-800 dark:text-gray-200 font-mono tracking-tighter leading-none">{totalClicks}</span>
        </div>
        <div className="w-px h-12 bg-gray-200 dark:bg-gray-700"></div>
        <div className="flex flex-col">
          <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-1">Compases</span>
          <span className="text-3xl font-black text-primary-600 dark:text-primary-400 font-mono tracking-tighter leading-none">{totalMeasures}</span>
        </div>
      </div>
      <button
        onClick={onReset}
        className="w-12 h-12 rounded-xl bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700 flex items-center justify-center text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-primary-500 hover:border-primary-200 dark:hover:border-primary-800 transition-all active:scale-95 shadow-sm"
        title="Resetear contadores (sin detener audio)"
      >
        <RotateCcw className="w-5 h-5" />
      </button>
    </div>
  )
}

function PolyrhythmControls({
  isActive,
  rhythmA,
  rhythmB,
  onToggle,
  onChangeB
}: {
  isActive: boolean
  rhythmA: number
  rhythmB: number
  onToggle: () => void
  onChangeB: (val: number) => void
}) {
  return (
    <div className="mb-6 bg-gray-50/50 dark:bg-gray-900/20 rounded-2xl p-4 border border-gray-100 dark:border-gray-800/50">
      <div className="flex items-center justify-between">
        <label className="block text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider cursor-pointer select-none" onClick={onToggle}>
          Modo Polirritmia
        </label>
        <button
          onClick={onToggle}
          className={cn(
            "relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 dark:focus:ring-offset-gray-900",
            isActive ? "bg-primary-500" : "bg-gray-300 dark:bg-gray-700"
          )}
        >
          <span
            className={cn(
              "inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-200",
              isActive ? "translate-x-6" : "translate-x-1"
            )}
          />
        </button>
      </div>
      
      <AnimatePresence>
        {isActive && (
          <motion.div 
            initial={{ opacity: 0, height: 0, marginTop: 0 }}
            animate={{ opacity: 1, height: 'auto', marginTop: 16 }}
            exit={{ opacity: 0, height: 0, marginTop: 0 }}
            className="overflow-hidden"
          >
            <div className="flex items-center gap-4 bg-white dark:bg-gray-800 p-4 rounded-xl border border-primary-100 dark:border-primary-900/50 shadow-sm">
              <div className="flex-1 text-center">
                <span className="block text-[10px] font-bold text-primary-500 dark:text-primary-400 uppercase mb-1">Ritmo A (Base)</span>
                <div className="text-2xl font-black text-gray-800 dark:text-gray-200">{rhythmA}</div>
              </div>
              <div className="text-gray-400 font-bold italic text-sm">contra</div>
              <div className="flex-1 text-center">
                <span className="block text-[10px] font-bold text-indigo-500 dark:text-indigo-400 uppercase mb-1">Ritmo B (Sec.)</span>
                <select
                  value={rhythmB}
                  onChange={(e) => onChangeB(parseInt(e.target.value))}
                  className="w-full bg-indigo-50/50 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-black cursor-pointer text-indigo-600 dark:text-indigo-400 text-center text-2xl"
                >
                  {[2, 3, 4, 5, 6, 7].map((num) => (
                    <option key={num} value={num}>{num}</option>
                  ))}
                </select>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ----------------------------------------------------------------------
// 2. Main Metronome Component
// ----------------------------------------------------------------------

export function Metronome() {
  const [mounted, setMounted] = useState(false)

  // Metronome State
  const [isPlaying, setIsPlaying] = useState(false)
  const [bpm, setBpm] = useState(120)
  const [bpmInput, setBpmInput] = useState('120')
  const [numerator, setNumerator] = useState(4)
  const [denominator, setDenominator] = useState(4)
  const [subdivision, setSubdivision] = useState<SubdivType>(1)
  const [volume, setVolume] = useState(0.8)
  const [isMuted, setIsMuted] = useState(false)
  const [soundProfile, setSoundProfile] = useState<SoundProfile>('woodblock')

  // Polyrhythm State
  const [isPolyrhythmActive, setIsPolyrhythmActive] = useState(false)
  const [rhythmB, setRhythmB] = useState(3)

  // Subdivision Tabs
  const [subdivisionTab, setSubdivisionTab] = useState<'regulares' | 'patrones'>('regulares')

  // Counter State
  const [totalClicks, setTotalClicks] = useState(0)
  const [totalMeasures, setTotalMeasures] = useState(0)

  // Real-time synchronization state for UI
  const [activeBeat, setActiveBeat] = useState(-1) // 0 to numerator - 1
  const [activeSubdivision, setActiveSubdivision] = useState(-1) // 0 to subdivision - 1
  const [flashActive, setFlashActive] = useState(false)
  const [isAccentFlash, setIsAccentFlash] = useState(false)
  const [flashBActive, setFlashBActive] = useState(false) // For Polyrhythm B flash
  const [pendulumSide, setPendulumSide] = useState<'left' | 'right'>('left')
  
  // Tap tempo state
  const [tapTimes, setTapTimes] = useState<number[]>([])

  // Web Audio & Scheduler Refs
  const audioContextRef = useRef<AudioContext | null>(null)
  const timerIdRef = useRef<NodeJS.Timeout | null>(null)
  
  // Beat-anchored pointers for Primary Rhythm (`slotTime = beatStartTime + offset * beatDuration`)
  const beatIndexRef = useRef<number>(0)
  const beatStartTimeRef = useRef<number>(0)
  const nextSlotIndexRef = useRef<number>(0)
  
  // Pointers for Rhythm B (Polyrhythm)
  const nextStepTimeBRef = useRef<number>(0)
  const currentStepBRef = useRef<number>(0)
  
  const timeoutsRef = useRef<Set<NodeJS.Timeout>>(new Set())
  const scheduledUiEventsRef = useRef<Set<{ time: number; id: NodeJS.Timeout }>>(new Set())
  const scheduledVoicesRef = useRef<Set<{ time: number; cancel: () => void }>>(new Set())
  const schedulerRef = useRef<(() => void) | null>(null)

  // Refs to maintain real-time values in audio loop without re-triggering effects
  const isPlayingRef = useRef(isPlaying)
  isPlayingRef.current = isPlaying
  const bpmRef = useRef(bpm)
  bpmRef.current = bpm
  const numeratorRef = useRef(numerator)
  numeratorRef.current = numerator
  const subdivisionRef = useRef(subdivision)
  subdivisionRef.current = subdivision
  const volumeRef = useRef(volume)
  volumeRef.current = volume
  const isMutedRef = useRef(isMuted)
  isMutedRef.current = isMuted
  const soundProfileRef = useRef(soundProfile)
  soundProfileRef.current = soundProfile
  
  const isPolyrhythmActiveRef = useRef(isPolyrhythmActive)
  isPolyrhythmActiveRef.current = isPolyrhythmActive
  const rhythmBRef = useRef(rhythmB)
  rhythmBRef.current = rhythmB

  // Track previous settings for dynamic on-the-fly tempo & subdivision changes
  const prevBpmRef = useRef(bpm)
  const prevSubdivisionRef = useRef<SubdivType>(subdivision)
  const wasPlayingRef = useRef(false)

  // Sync BPM text input when numeric BPM state changes
  useEffect(() => { setBpmInput(bpm.toString()) }, [bpm])

  // Synchronize on-the-fly BPM or Subdivision changes immediately without phase drift
  useEffect(() => {
    const ctx = audioContextRef.current
    const tempoChanged = prevBpmRef.current !== bpm
    const subdivChanged = prevSubdivisionRef.current !== subdivision

    if (wasPlayingRef.current && isPlaying && ctx && (tempoChanged || subdivChanged)) {
      const now = ctx.currentTime
      const cutoffTime = now + 0.005

      // 1. Cancel all queued lookahead audio clicks at or after `cutoffTime`
      scheduledVoicesRef.current.forEach((voice) => {
        if (voice.time >= cutoffTime) {
          voice.cancel()
          scheduledVoicesRef.current.delete(voice)
        }
      })

      // 2. Cancel all queued lookahead UI slot updates at or after `cutoffTime`
      scheduledUiEventsRef.current.forEach((ev) => {
        if (ev.time >= cutoffTime) {
          clearTimeout(ev.id)
          timeoutsRef.current.delete(ev.id)
          scheduledUiEventsRef.current.delete(ev)
        }
      })

      // 3. Preserve exact beat anchor and fractional position within the active beat
      const prevBeatDuration = 60.0 / prevBpmRef.current
      const newBeatDuration = 60.0 / bpm
      const relBeats = (now - beatStartTimeRef.current) / prevBeatDuration
      const beatShift = Math.floor(relBeats)
      const activeBeatIdx = Math.max(0, beatIndexRef.current + beatShift)
      const beatFrac = Math.max(0, Math.min(0.999999, relBeats - beatShift))
      const newBeatStartTime = now - beatFrac * newBeatDuration

      const newSpec = RHYTHM_SPECS[subdivision]
      let foundSlot = -1
      for (let s = 0; s < newSpec.offsets.length; s++) {
        if (newBeatStartTime + newSpec.offsets[s] * newBeatDuration >= cutoffTime) {
          foundSlot = s
          break
        }
      }

      if (foundSlot !== -1) {
        beatIndexRef.current = activeBeatIdx
        beatStartTimeRef.current = newBeatStartTime
        nextSlotIndexRef.current = foundSlot
      } else {
        beatIndexRef.current = activeBeatIdx + 1
        beatStartTimeRef.current = newBeatStartTime + newBeatDuration
        nextSlotIndexRef.current = 0
      }

      // Scale Rhythm B pointer if BPM changed
      if (isPolyrhythmActive && tempoChanged) {
        const remainingB = Math.max(
          0.005,
          (nextStepTimeBRef.current - now) * (prevBpmRef.current / bpm)
        )
        nextStepTimeBRef.current = now + remainingB
      }

      if (timerIdRef.current) {
        clearTimeout(timerIdRef.current)
        timerIdRef.current = null
      }
      schedulerRef.current?.()
    }

    prevBpmRef.current = bpm
    prevSubdivisionRef.current = subdivision
    wasPlayingRef.current = isPlaying
  }, [bpm, subdivision, isPlaying, numerator, isPolyrhythmActive, rhythmB])

  // Mount check
  useEffect(() => {
    setMounted(true)
    const currentTimeout = timeoutsRef.current
    const currentVoices = scheduledVoicesRef.current
    return () => {
      if (timerIdRef.current) clearTimeout(timerIdRef.current)
      currentTimeout.forEach((id) => clearTimeout(id))
      currentVoices.forEach((v) => v.cancel())
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close()
      }
    }
  }, [])

  const initAudioContext = () => {
    if (!audioContextRef.current) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext
      audioContextRef.current = new AudioContextClass()
    }
    if (audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume()
    }
    return audioContextRef.current
  }

  // Audio synthesis helper for primary rhythm
  const playClick = (time: number, clickLevel: ClickLevel) => {
    const ctx = audioContextRef.current
    if (!ctx || isMutedRef.current || volumeRef.current <= 0) return

    const playTime = Math.max(time, ctx.currentTime)
    const osc = ctx.createOscillator()
    const gainNode = ctx.createGain()
    let oscRing: OscillatorNode | null = null
    let gainRing: GainNode | null = null

    osc.connect(gainNode)
    gainNode.connect(ctx.destination)

    const masterVol = volumeRef.current
    let toneVolume = masterVol
    let frequency = 840
    let decayTime = 0.06

    if (clickLevel === 'downbeat') {
      frequency = 1050
      toneVolume = masterVol * 1.0
      decayTime = 0.075
    } else if (clickLevel === 'beat') {
      frequency = 840
      toneVolume = masterVol * 0.78
      decayTime = 0.06
    } else if (clickLevel === 'micro-accent') {
      frequency = 680
      toneVolume = masterVol * 0.52
      decayTime = 0.05
    } else { // subdivision (uniform soft click)
      frequency = 520
      toneVolume = masterVol * 0.22
      decayTime = 0.036
    }

    if (soundProfileRef.current === 'woodblock') {
      osc.type = 'triangle' 
      osc.frequency.setValueAtTime(frequency * 1.6, playTime)
      osc.frequency.exponentialRampToValueAtTime(frequency, playTime + 0.004)
      
      gainNode.gain.setValueAtTime(0.001, playTime)
      gainNode.gain.linearRampToValueAtTime(toneVolume, playTime + 0.002)
      gainNode.gain.exponentialRampToValueAtTime(0.001, playTime + decayTime)
    } else if (soundProfileRef.current === 'sine') {
      osc.type = 'sine' 
      osc.frequency.setValueAtTime(frequency, playTime)
      
      gainNode.gain.setValueAtTime(0.001, playTime)
      gainNode.gain.linearRampToValueAtTime(toneVolume, playTime + 0.002)
      gainNode.gain.exponentialRampToValueAtTime(0.001, playTime + decayTime)
    } else {
      osc.type = 'square' 
      osc.frequency.setValueAtTime(frequency, playTime)
      
      gainNode.gain.setValueAtTime(0.001, playTime)
      gainNode.gain.linearRampToValueAtTime(toneVolume, playTime + 0.002)
      gainNode.gain.exponentialRampToValueAtTime(0.001, playTime + decayTime)

      oscRing = ctx.createOscillator()
      gainRing = ctx.createGain()
      oscRing.type = 'sine'
      oscRing.frequency.setValueAtTime(frequency * 1.48, playTime)
      
      gainRing.gain.setValueAtTime(0.001, playTime)
      gainRing.gain.linearRampToValueAtTime(toneVolume * 0.3, playTime + 0.002)
      gainRing.gain.exponentialRampToValueAtTime(0.001, playTime + decayTime * 0.8)
      
      oscRing.connect(gainRing)
      gainRing.connect(ctx.destination)
      oscRing.start(playTime)
      oscRing.stop(playTime + decayTime)
      const ringOscRef = oscRing
      const ringGainRef = gainRing
      oscRing.onended = () => {
        ringOscRef.disconnect()
        ringGainRef.disconnect()
      }
    }

    const voiceEntry = {
      time: playTime,
      cancel: () => {
        // Disconnect & mute GainNodes first so no sound can leak even if osc.stop() throws before playTime
        try {
          gainNode.gain.cancelScheduledValues(0)
          gainNode.gain.setValueAtTime(0, 0)
          gainNode.disconnect()
        } catch {
          // Ignore
        }
        try {
          osc.disconnect()
          osc.stop()
        } catch {
          // Ignore if not started or already stopped
        }
        if (gainRing) {
          try {
            gainRing.gain.cancelScheduledValues(0)
            gainRing.gain.setValueAtTime(0, 0)
            gainRing.disconnect()
          } catch {
            // Ignore
          }
        }
        if (oscRing) {
          try {
            oscRing.disconnect()
            oscRing.stop()
          } catch {
            // Ignore
          }
        }
      },
    }
    scheduledVoicesRef.current.add(voiceEntry)

    osc.start(playTime)
    osc.stop(playTime + decayTime)

    osc.onended = () => {
      scheduledVoicesRef.current.delete(voiceEntry)
      osc.disconnect()
      gainNode.disconnect()
    }
  }

  // Audio synthesis helper for rhythm B (Polyrhythm)
  const playPolyrhythmClick = (time: number) => {
    const ctx = audioContextRef.current
    if (!ctx || isMutedRef.current || volumeRef.current <= 0) return

    const playTime = Math.max(time, ctx.currentTime)
    const osc = ctx.createOscillator()
    const gainNode = ctx.createGain()
    osc.connect(gainNode)
    gainNode.connect(ctx.destination)

    // Distinctive tone for Rhythm B (Triangle wave, lower pitch)
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(650, playTime) 
    osc.frequency.exponentialRampToValueAtTime(500, playTime + 0.02)
    
    const vol = volumeRef.current * 0.6
    gainNode.gain.setValueAtTime(0.001, playTime)
    gainNode.gain.linearRampToValueAtTime(vol, playTime + 0.002)
    gainNode.gain.exponentialRampToValueAtTime(0.001, playTime + 0.05)

    osc.start(playTime)
    osc.stop(playTime + 0.05)
    
    osc.onended = () => {
      osc.disconnect()
      gainNode.disconnect()
    }
  }

  // Web Audio precise scheduler loop driven by exact fractional offsets (`beatStartTime + offset * beatDuration`)
  const scheduler = () => {
    const ctx = audioContextRef.current
    if (!ctx) return

    const scheduleAheadTime = 0.15 // lookahead window (seconds)
    const lookahead = 25.0 // polling frequency (ms)

    // 1. Process Primary Rhythm (Rhythm A)
    while (true) {
      const currentSub = subdivisionRef.current
      const currentNum = numeratorRef.current
      const beatDuration = 60.0 / bpmRef.current
      const spec = RHYTHM_SPECS[currentSub]
      const slotCount = spec.offsets.length

      if (nextSlotIndexRef.current >= slotCount) {
        beatStartTimeRef.current += beatDuration
        beatIndexRef.current += 1
        nextSlotIndexRef.current = 0
        continue
      }

      const subIndex = nextSlotIndexRef.current
      const offset = spec.offsets[subIndex]
      const slotTime = beatStartTimeRef.current + offset * beatDuration

      if (slotTime >= ctx.currentTime + scheduleAheadTime) {
        break
      }

      const beatInMeasure = beatIndexRef.current % currentNum
      const shouldPlay = spec.active[subIndex]
      const clickLevel = getClickLevel(currentSub, beatInMeasure, subIndex)

      // Counter Updates & Polyrhythm Sync at exact start of beat (`subIndex === 0`, `offset === 0`)
      if (subIndex === 0) {
        const delayMs = (slotTime - ctx.currentTime) * 1000
        const counterTimeout = setTimeout(() => {
          timeoutsRef.current.delete(counterTimeout)
          if (!isPlayingRef.current) return
          setTotalClicks((c) => c + 1)
          if (beatInMeasure === 0) {
            setTotalMeasures((m) => m + 1)
          }
        }, Math.max(0, delayMs))
        timeoutsRef.current.add(counterTimeout)

        if (beatInMeasure === 0 && isPolyrhythmActiveRef.current) {
          nextStepTimeBRef.current = slotTime
          currentStepBRef.current = 0
        }
      }

      if (shouldPlay) {
        playClick(slotTime, clickLevel)
      }

      // UI Syllable & Beat Highlight Updates synchronized with `slotTime`
      const nextOffset = subIndex + 1 < slotCount ? spec.offsets[subIndex + 1] : 1.0
      const slotDurationMs = (nextOffset - offset) * beatDuration * 1000
      const delayMs = (slotTime - ctx.currentTime) * 1000
      const flashDuration = Math.min(85, Math.max(35, slotDurationMs * 0.45))
      const tickRate = bpmRef.current * slotCount
      const swingOnSubdivision = tickRate <= 240

      const uiEntry = { time: slotTime, id: null as unknown as NodeJS.Timeout }
      const timeoutId = setTimeout(() => {
        scheduledUiEventsRef.current.delete(uiEntry)
        timeoutsRef.current.delete(timeoutId)
        if (!isPlayingRef.current) return

        setActiveBeat(beatInMeasure)
        setActiveSubdivision(subIndex)

        if (shouldPlay) {
          setIsAccentFlash(clickLevel === 'downbeat')
          setFlashActive(true)

          const flashTimeout = setTimeout(() => {
            timeoutsRef.current.delete(flashTimeout)
            if (!isPlayingRef.current) return
            setFlashActive(false)
          }, flashDuration)
          timeoutsRef.current.add(flashTimeout)
        }

        if (swingOnSubdivision && shouldPlay) {
          setPendulumSide((prev) => (prev === 'left' ? 'right' : 'left'))
        } else if (subIndex === 0) {
          setPendulumSide((prev) => (prev === 'left' ? 'right' : 'left'))
        }
      }, Math.max(0, delayMs))

      uiEntry.id = timeoutId
      scheduledUiEventsRef.current.add(uiEntry)
      timeoutsRef.current.add(timeoutId)

      // Advance slot pointer within current beat
      nextSlotIndexRef.current += 1
    }

    // 2. Process Secondary Rhythm (Rhythm B) if active
    if (isPolyrhythmActiveRef.current) {
      const polyB = rhythmBRef.current
      const currentNum = numeratorRef.current
      const measureDuration = (60.0 / bpmRef.current) * currentNum
      const stepDurationB = measureDuration / polyB

      while (nextStepTimeBRef.current < ctx.currentTime + scheduleAheadTime) {
        const stepB = currentStepBRef.current % polyB

        // Play sound if not the very first beat (which is already covered by primary accent)
        if (stepB !== 0) {
          playPolyrhythmClick(nextStepTimeBRef.current)
        }

        // UI Flash for B
        const delayMs = (nextStepTimeBRef.current - ctx.currentTime) * 1000
        const flashId = setTimeout(() => {
          timeoutsRef.current.delete(flashId)
          if (!isPlayingRef.current) return
          setFlashBActive(true)
          const fT = setTimeout(() => {
            timeoutsRef.current.delete(fT)
            if (!isPlayingRef.current) return
            setFlashBActive(false)
          }, 60)
          timeoutsRef.current.add(fT)
        }, Math.max(0, delayMs))
        timeoutsRef.current.add(flashId)

        // Advance B Scheduler
        nextStepTimeBRef.current += stepDurationB
        currentStepBRef.current++
      }
    }

    // Queue next tick
    timerIdRef.current = setTimeout(scheduler, lookahead)
  }
  schedulerRef.current = scheduler

  const togglePlay = () => {
    if (isPlaying) {
      isPlayingRef.current = false
      if (timerIdRef.current) {
        clearTimeout(timerIdRef.current)
        timerIdRef.current = null
      }
      timeoutsRef.current.forEach((id) => clearTimeout(id))
      timeoutsRef.current.clear()
      scheduledUiEventsRef.current.clear()
      scheduledVoicesRef.current.forEach((v) => v.cancel())
      scheduledVoicesRef.current.clear()

      if (audioContextRef.current) {
        audioContextRef.current.close()
        audioContextRef.current = null
      }

      setIsPlaying(false)
      setActiveBeat(-1)
      setActiveSubdivision(-1)
      setFlashActive(false)
      setFlashBActive(false)
    } else {
      const ctx = initAudioContext()
      
      // Start slightly in the future to allow setup
      const startTime = ctx.currentTime + 0.05
      beatIndexRef.current = 0
      beatStartTimeRef.current = startTime
      nextSlotIndexRef.current = 0
      nextStepTimeBRef.current = startTime
      currentStepBRef.current = 0

      isPlayingRef.current = true
      setIsPlaying(true)
      scheduler()
    }
  }

  const handleTap = () => {
    const now = performance.now()
    const cutoff = now - 2000
    const currentTaps = tapTimes.filter(t => t > cutoff)
    const newTaps = [...currentTaps, now]
    setTapTimes(newTaps)

    if (newTaps.length >= 2) {
      const intervals = []
      for (let i = 1; i < newTaps.length; i++) {
        intervals.push(newTaps[i] - newTaps[i - 1])
      }
      const avgInterval = intervals.reduce((sum, val) => sum + val, 0) / intervals.length
      const calculatedBpm = Math.round(60000 / avgInterval)
      const clampedBpm = Math.max(10, Math.min(280, calculatedBpm))
      setBpm(clampedBpm)
    }
  }

  const adjustBpm = (amount: number) => {
    setBpm((prev) => Math.max(10, Math.min(280, prev + amount)))
  }

  const handleResetCounters = () => {
    setTotalClicks(0)
    setTotalMeasures(0)
  }

  const handleSelectSubdivision = (nextSub: SubdivType) => {
    subdivisionRef.current = nextSub
    setSubdivision(nextSub)
    if (!isPlayingRef.current) {
      setActiveBeat(-1)
      setActiveSubdivision(-1)
      setFlashActive(false)
    }
  }

  const activeSpec = RHYTHM_SPECS[subdivision]
  const ticksCount = activeSpec.offsets.length
  const currentTickRate = bpm * ticksCount
  const swingDuration = (currentTickRate <= 240) ? 60 / currentTickRate : 60 / bpm

  if (!mounted) {
    return (
      <div className="w-full max-w-xl mx-auto bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-8 shadow-md animate-pulse">
        <div className="h-6 w-1/3 bg-gray-200 dark:bg-gray-700 rounded mb-6 mx-auto" />
        <div className="h-24 bg-gray-200 dark:bg-gray-700 rounded-full w-24 mx-auto mb-8" />
        <div className="h-10 bg-gray-200 dark:bg-gray-700 rounded w-full mb-4" />
        <div className="h-12 bg-gray-200 dark:bg-gray-700 rounded w-1/2 mx-auto" />
      </div>
    )
  }

  return (
    <div className="w-full max-w-xl mx-auto bg-gradient-to-b from-white to-gray-50 dark:from-gray-800 dark:to-gray-900 rounded-3xl border border-gray-200/80 dark:border-gray-800/80 p-8 shadow-2xl relative overflow-hidden backdrop-blur-md">
      {/* Decorative subtle top radial gradient */}
      <div className="absolute -top-32 -left-32 w-64 h-64 bg-primary-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -top-32 -right-32 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Counter Component */}
      <MetronomeCounter 
        totalClicks={totalClicks} 
        totalMeasures={totalMeasures} 
        onReset={handleResetCounters} 
      />

      {/* Pendulum Indicator */}
      <div className="w-full h-12 bg-gray-100/60 dark:bg-gray-950/50 rounded-2xl border border-gray-200/50 dark:border-gray-800/50 flex items-center justify-center relative overflow-hidden mb-8">
        <div className="absolute w-[80%] h-0.5 bg-gray-200 dark:bg-gray-800" />
        
        <motion.div
          className={cn(
            "w-5 h-5 rounded-full absolute z-10 transition-colors duration-200",
            isPlaying 
              ? isAccentFlash && flashActive
                ? "bg-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.8)]"
                : flashActive
                  ? "bg-primary-500 shadow-[0_0_15px_rgba(139,92,246,0.8)]"
                  : "bg-primary-600 shadow-[0_0_8px_rgba(124,58,237,0.4)]"
              : "bg-gray-400 dark:bg-gray-600"
          )}
          animate={{
            x: isPlaying ? (pendulumSide === 'left' ? '-160px' : '160px') : '0px'
          }}
          transition={{
            duration: isPlaying ? swingDuration : 0.5,
            ease: "easeInOut"
          }}
        />

        {/* Center line mark */}
        <div className="absolute w-0.5 h-3 bg-gray-300 dark:bg-gray-750" />
      </div>

      {/* BPM Controls */}
      <div className="flex flex-col items-center justify-center mb-8 relative">
        <div className="relative w-44 h-44 rounded-full flex items-center justify-center border-4 border-gray-200/60 dark:border-gray-800/60 shadow-[inset_0_2px_4px_rgba(0,0,0,0.06)] bg-white dark:bg-gray-950 transition-all duration-300">
          
          <div
            className={cn(
              "absolute inset-0 rounded-full transition-all duration-100 pointer-events-none border-4 opacity-0 scale-100",
              flashActive && isAccentFlash && "border-emerald-500 opacity-90 scale-105 shadow-[0_0_20px_rgba(16,185,129,0.4)]",
              flashActive && !isAccentFlash && "border-primary-500 opacity-70 scale-103 shadow-[0_0_15px_rgba(139,92,246,0.3)]",
              isPolyrhythmActive && flashBActive && !flashActive && "border-indigo-500 opacity-60 scale-103 shadow-[0_0_12px_rgba(99,102,241,0.4)]"
            )}
          />

          <div className="text-center select-none flex flex-col items-center justify-center">
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={bpmInput}
              onChange={(e) => {
                const valStr = e.target.value.replace(/\D/g, '')
                setBpmInput(valStr)
                const val = parseInt(valStr)
                if (!isNaN(val) && val >= 10 && val <= 280) {
                  setBpm(val)
                }
              }}
              onBlur={() => {
                const val = parseInt(bpmInput)
                if (isNaN(val) || val < 10) {
                  setBpm(10)
                  setBpmInput('10')
                } else if (val > 280) {
                  setBpm(280)
                  setBpmInput('280')
                } else {
                  setBpm(val)
                  setBpmInput(val.toString())
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur()
              }}
              className="w-28 text-5xl font-black text-center tracking-tight text-gray-900 dark:text-white font-mono bg-transparent border-b-2 border-transparent hover:border-gray-250 dark:hover:border-gray-700 focus:border-primary-500 dark:focus:border-primary-400 focus:outline-none py-0"
              title="Haz clic para escribir el BPM"
            />
            <p className="text-xs uppercase tracking-widest text-gray-400 font-semibold mt-1">BPM</p>
          </div>
        </div>

        <div className="flex items-center gap-2 mt-6">
          <button onClick={() => adjustBpm(-5)} className="w-10 h-10 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 flex items-center justify-center font-bold hover:bg-gray-50 hover:border-gray-300 active:scale-95 transition-all text-gray-600 dark:text-gray-300">-5</button>
          <button onClick={() => adjustBpm(-1)} className="w-10 h-10 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 flex items-center justify-center hover:bg-gray-50 hover:border-gray-300 active:scale-95 transition-all text-gray-600 dark:text-gray-300"><Minus className="w-4 h-4" /></button>
          <button onClick={handleTap} className="px-5 h-10 rounded-xl bg-primary-50 dark:bg-primary-950/30 border border-primary-200 dark:border-primary-800/60 text-primary-600 dark:text-primary-400 font-semibold text-sm flex items-center gap-1.5 hover:bg-primary-100 active:scale-95 transition-all shadow-sm"><RefreshCw className="w-3.5 h-3.5" /><span>Tap Tempo</span></button>
          <button onClick={() => adjustBpm(1)} className="w-10 h-10 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 flex items-center justify-center hover:bg-gray-50 hover:border-gray-300 active:scale-95 transition-all text-gray-600 dark:text-gray-300"><Plus className="w-4 h-4" /></button>
          <button onClick={() => adjustBpm(5)} className="w-10 h-10 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 flex items-center justify-center font-bold hover:bg-gray-50 hover:border-gray-300 active:scale-95 transition-all text-gray-600 dark:text-gray-300">+5</button>
        </div>

        <div className="w-full mt-6 px-4">
          <input
            type="range"
            min="10"
            max="280"
            value={bpm}
            onChange={(e) => setBpm(parseInt(e.target.value))}
            className="w-full h-1.5 bg-gray-200 dark:bg-gray-800 rounded-lg appearance-none cursor-pointer accent-primary-500"
          />
          <div className="flex justify-between text-xs text-gray-400 mt-1 select-none font-medium">
            <span>10 Largo</span>
            <span>120 Moderato</span>
            <span>280 Prestissimo</span>
          </div>
        </div>
      </div>

      {/* Interactive Beat Grid */}
      <div className="mb-8 select-none">
        <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-3 text-center">
          Estructura del Compás ({numerator}/{denominator})
        </p>
        
        <div className="flex justify-center gap-2.5 flex-wrap">
          {Array.from({ length: numerator }).map((_, beatIdx) => {
            const isCurrent = isPlaying && activeBeat === beatIdx
            const isFirstBeat = beatIdx === 0
            
            return (
              <div
                key={beatIdx}
                className={cn(
                  "flex flex-col items-center gap-2 px-2.5 py-2 rounded-2xl border transition-colors duration-150",
                  isCurrent
                    ? isFirstBeat
                      ? "bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-400/50 dark:border-emerald-700/60"
                      : "bg-primary-50/40 dark:bg-primary-950/20 border-primary-400/40 dark:border-primary-700/50"
                    : "bg-gray-50/70 dark:bg-gray-900/40 border-gray-200/70 dark:border-gray-800/70"
                )}
              >
                <motion.div
                  className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm border-2 transition-all duration-105 relative",
                    isFirstBeat
                      ? isCurrent && flashActive
                        ? "bg-emerald-500 border-emerald-500 text-white shadow-[0_0_15px_rgba(16,185,129,0.7)] scale-110"
                        : isCurrent
                          ? "bg-emerald-500/20 border-emerald-500 text-emerald-700 dark:text-emerald-300"
                          : "bg-emerald-50/20 dark:bg-emerald-950/10 border-emerald-500/40 text-emerald-600 dark:text-emerald-500"
                      : isCurrent && flashActive
                        ? "bg-primary-500 border-primary-500 text-white shadow-[0_0_12px_rgba(139,92,246,0.6)] scale-108"
                        : isCurrent
                          ? "bg-primary-500/20 border-primary-500 text-primary-700 dark:text-primary-300"
                          : "bg-gray-50 dark:bg-gray-800/40 border-gray-300 dark:border-gray-700 text-gray-500 dark:text-gray-400"
                  )}
                  animate={{ scale: isCurrent && flashActive ? 1.1 : 1.0 }}
                  transition={{ duration: 0.05 }}
                >
                  {beatIdx + 1}
                </motion.div>

                <div
                  className={cn(
                    "flex items-center justify-center",
                    ticksCount <= 4 ? "gap-1" : "gap-0.5"
                  )}
                >
                  {Array.from({ length: ticksCount }).map((_, subIdx) => {
                    const isSlotNow = isPlaying && activeBeat === beatIdx && activeSubdivision === subIdx
                    const isSilenced = isSubdivisionSilenced(subdivision, subIdx)
                    const clickLvl = getClickLevel(subdivision, beatIdx, subIdx)
                    const label = getSlotLabel(subdivision, beatIdx, subIdx)
                    const isGroupDivider = activeSpec.groupDividerIndex === subIdx
                    const isFirstGroupAccent =
                      (subdivision === 6 || subdivision === 'tresillos-semicorchea' || subdivision === 8) &&
                      subIdx === 0

                    return (
                      <Fragment key={subIdx}>
                        {isGroupDivider && (
                          <span
                            aria-hidden="true"
                            className="mx-0.5 text-[10px] font-semibold text-gray-300 dark:text-gray-600 select-none"
                          >
                            |
                          </span>
                        )}
                        <span
                          className={cn(
                            "inline-flex items-center justify-center rounded-md border font-mono leading-none transition-all duration-75",
                            ticksCount <= 4
                              ? "min-w-[20px] h-5 px-1 text-[11px]"
                              : ticksCount <= 6
                                ? "min-w-[18px] h-5 px-1 text-[10px]"
                                : "min-w-[16px] h-[18px] px-0.5 text-[10px]",
                            isSilenced
                              ? "text-slate-400/40 dark:text-slate-500/40 bg-gray-100/50 dark:bg-gray-800/40 border-dashed border-gray-300/60 dark:border-gray-700/60 font-bold"
                              : isSlotNow
                                ? clickLvl === 'downbeat'
                                  ? "bg-emerald-500 border-emerald-400 text-white font-black shadow-[0_0_10px_rgba(16,185,129,0.75)] scale-110 z-10"
                                  : clickLvl === 'micro-accent'
                                    ? "bg-cyan-500 border-cyan-400 text-white font-black shadow-[0_0_10px_rgba(6,182,212,0.75)] scale-110 z-10"
                                    : "bg-gradient-to-br from-primary-500 to-cyan-500 border-primary-400 text-white font-black shadow-[0_0_10px_rgba(139,92,246,0.75)] scale-110 z-10"
                                : isFirstGroupAccent
                                  ? "bg-primary-50 dark:bg-primary-950/50 border-primary-400/70 dark:border-primary-600/70 text-primary-700 dark:text-primary-300 font-extrabold"
                                  : isGroupDivider
                                    ? "bg-cyan-50 dark:bg-cyan-950/50 border-cyan-400/70 dark:border-cyan-600/70 text-cyan-700 dark:text-cyan-300 font-extrabold"
                                    : "bg-white dark:bg-gray-800/90 border-gray-200 dark:border-gray-700 text-slate-700 dark:text-slate-200 font-bold"
                          )}
                        >
                          {label}
                        </span>
                      </Fragment>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <hr className="border-gray-200 dark:border-gray-800 my-6" />

      {/* Polyrhythm Controls */}
      <PolyrhythmControls
        isActive={isPolyrhythmActive}
        rhythmA={numerator}
        rhythmB={rhythmB}
        onToggle={() => setIsPolyrhythmActive(!isPolyrhythmActive)}
        onChangeB={setRhythmB}
      />

      {/* Controls Panel */}
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-2">Compás (Num)</label>
            <select
              value={numerator}
              onChange={(e) => {
                const nextNum = parseInt(e.target.value)
                setNumerator(nextNum)
                if (!isPlayingRef.current) {
                  setActiveBeat(-1)
                  setActiveSubdivision(-1)
                } else if (activeBeat >= nextNum) {
                  setActiveSubdivision(-1)
                }
              }}
              className="w-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 font-semibold cursor-pointer text-gray-700 dark:text-gray-300"
            >
              {NUMERATORS.map((num) => <option key={num} value={num}>{num} tiempos</option>)}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-2">Unidad (Den)</label>
            <select
              value={denominator}
              onChange={(e) => setDenominator(parseInt(e.target.value))}
              className="w-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 font-semibold cursor-pointer text-gray-700 dark:text-gray-300"
            >
              {DENOMINATORS.map((den) => <option key={den} value={den}>/{den}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-2">Subdivisiones</label>

          <RhythmNotation subdivision={subdivision} />

          <div className="flex rounded-xl bg-gray-100 dark:bg-gray-950 p-1 border border-gray-200/50 dark:border-gray-800/50 mb-3">
            <button
              onClick={() => setSubdivisionTab('regulares')}
              className={cn(
                "flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200",
                subdivisionTab === 'regulares'
                  ? "bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm"
                  : "text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200"
              )}
            >
              Regulares
            </button>
            <button
              onClick={() => setSubdivisionTab('patrones')}
              className={cn(
                "flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200",
                subdivisionTab === 'patrones'
                  ? "bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm"
                  : "text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200"
              )}
            >
              Patrones / Irregulares
            </button>
          </div>

          {subdivisionTab === 'regulares' ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {REGULAR_SUBDIVISIONS.map((subOption) => (
                <button
                  key={String(subOption.value)}
                  onClick={() => handleSelectSubdivision(subOption.value)}
                  className={cn(
                    "py-2 px-1.5 min-h-[38px] flex items-center justify-center text-center leading-tight rounded-xl text-xs font-semibold border transition-all duration-200 active:scale-95",
                    subdivision === subOption.value
                      ? "bg-primary-600 border-primary-600 text-white shadow-sm shadow-primary-500/20"
                      : "bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700"
                  )}
                >
                  {subOption.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {PATTERN_SUBDIVISIONS.map((subOption) => (
                <button
                  key={String(subOption.value)}
                  onClick={() => handleSelectSubdivision(subOption.value)}
                  className={cn(
                    "py-2 px-1.5 min-h-[38px] flex items-center justify-center text-center leading-tight rounded-xl text-xs font-semibold border transition-all duration-200 active:scale-95",
                    subdivision === subOption.value
                      ? "bg-primary-600 border-primary-600 text-white shadow-sm shadow-primary-500/20"
                      : "bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700"
                  )}
                >
                  {subOption.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
          <div>
            <label className="block text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-2">Tipo de Sonido</label>
            <div className="flex rounded-xl bg-gray-100 dark:bg-gray-950 p-1 border border-gray-200/50 dark:border-gray-800/50">
              {(
                [
                  { id: 'woodblock', label: 'Madera' },
                  { id: 'sine', label: 'Digital' },
                  { id: 'cowbell', label: 'Campana' },
                ] as const
              ).map((sound) => (
                <button
                  key={sound.id}
                  onClick={() => setSoundProfile(sound.id)}
                  className={cn(
                    "flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200",
                    soundProfile === sound.id
                      ? "bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm"
                      : "text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200"
                  )}
                >
                  {sound.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-2">Volumen</label>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsMuted(!isMuted)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                {isMuted || volume === 0 ? <VolumeX className="w-4 h-4 text-red-500" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={isMuted ? 0 : volume}
                onChange={(e) => {
                  setVolume(parseFloat(e.target.value))
                  if (isMuted) setIsMuted(false)
                }}
                className="w-full h-1 bg-gray-200 dark:bg-gray-800 rounded-lg appearance-none cursor-pointer accent-primary-500"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8 flex justify-center">
        <button
          onClick={togglePlay}
          className={cn(
            "w-20 h-20 rounded-full flex items-center justify-center text-white transition-all duration-300 shadow-xl active:scale-95 focus:outline-none focus:ring-4 focus:ring-offset-2 select-none z-10",
            isPlaying
              ? "bg-red-500 hover:bg-red-600 shadow-red-500/20 focus:ring-red-300 dark:focus:ring-offset-gray-900"
              : "bg-gradient-to-r from-primary-600 to-indigo-600 hover:from-primary-700 hover:to-indigo-700 shadow-primary-600/30 focus:ring-primary-300 dark:focus:ring-offset-gray-900"
          )}
        >
          {isPlaying ? <Square className="w-8 h-8 fill-white stroke-none" /> : <Play className="w-8 h-8 fill-white stroke-none ml-1" />}
        </button>
      </div>

      <div className="mt-6 text-center select-none">
        <div className="inline-flex items-center gap-1.5 text-xs text-gray-400 font-semibold px-3 py-1 rounded-full bg-gray-100/40 dark:bg-gray-800/30 border border-gray-200/30 dark:border-gray-800/40">
          <Music className="w-3 h-3 text-primary-500" />
          <span>Advanced Audio Engine</span>
        </div>
      </div>
    </div>
  )
}
