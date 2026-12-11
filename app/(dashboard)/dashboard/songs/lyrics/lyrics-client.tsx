'use client'

import React, { useState, useMemo, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { 
  FileText, 
  Music, 
  Plus, 
  Search, 
  SlidersHorizontal, 
  ExternalLink,
  Star,
  Quote,
  AlignLeft,
  Sparkles,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Youtube,
  Play,
  FolderPlus,
  Folder,
  ArrowUp,
  ArrowDown,
  Settings
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DeleteSongModal } from '@/components/songs/DeleteSongModal'
import { CreateRepertoireModal } from '@/components/repertoires/CreateRepertoireModal'
import { ManageRepertoireModal } from '@/components/repertoires/ManageRepertoireModal'
import { SongRepertoireModal } from '@/components/repertoires/SongRepertoireModal'
import { getYouTubeThumbnailUrl } from '@/lib/youtube'
import { useAuth } from '@/lib/context/auth-context'
import { RepertoireData } from '@/types/repertoire'

interface SerializedSong {
  id: string
  title: string
  artist: string | null
  key: string | null
  timeSignature: string | null
  tempo: number | null
  genre: string | null
  content: string
  lyrics: string
  chords: string
  tags: string[]
  isFavorite: boolean
  sections?: any
  youtubeUrl?: string | null
  createdAt: string
  updatedAt: string
}

interface LyricsClientProps {
  initialSongs: SerializedSong[]
  initialRepertoires?: RepertoireData[]
  initialRepertoireId?: string | null
}

/**
 * Extrae un extracto limpio de letra a partir del modelo Song
 */
function extractLyricsSnippet(song: SerializedSong): { text: string; hasLyrics: boolean; linesCount: number } {
  // 1. Extraer de sections.lyrics si existen
  if (Array.isArray(song.sections) && song.sections.length > 0) {
    const extractedLines: string[] = []
    for (const section of song.sections) {
      if (section.lyrics && typeof section.lyrics === 'string' && section.lyrics.trim().length > 0) {
        extractedLines.push(...section.lyrics.split('\n').map((l: string) => l.trim()).filter(Boolean))
      } else if (Array.isArray(section.lines)) {
        for (const line of section.lines) {
          if (line.lyrics && line.lyrics.trim().length > 0) {
            extractedLines.push(line.lyrics.trim())
          }
        }
      }
    }
    if (extractedLines.length > 0) {
      return {
        text: extractedLines.slice(0, 3).join('\n'),
        hasLyrics: true,
        linesCount: extractedLines.length,
      }
    }
  }

  // 2. Campo lyrics directo
  if (song.lyrics && song.lyrics.trim().length > 0) {
    const lines = song.lyrics.split('\n').map(l => l.trim()).filter(Boolean)
    return {
      text: lines.slice(0, 3).join('\n'),
      hasLyrics: true,
      linesCount: lines.length,
    }
  }

  // 3. Fallback: campo content (limpiando posibles corchetes o etiquetas de acordes)
  if (song.content && song.content.trim().length > 0) {
    const cleaned = song.content
      .replace(/\[[^\]]*\]/g, '') // Quitar acordes en corchetes [C], [Am], etc.
      .split('\n')
      .map(l => l.trim())
      .filter(l => l.length > 0 && !l.startsWith('#'))
    if (cleaned.length > 0) {
      return {
        text: cleaned.slice(0, 3).join('\n'),
        hasLyrics: true,
        linesCount: cleaned.length,
      }
    }
  }

  return {
    text: '',
    hasLyrics: false,
    linesCount: 0,
  }
}

export function LyricsClient({ initialSongs, initialRepertoires = [], initialRepertoireId = null }: LyricsClientProps) {
  const router = useRouter()
  const { isAdmin } = useAuth()
  const [songs, setSongs] = useState<SerializedSong[]>(initialSongs)
  const [repertoires, setRepertoires] = useState<RepertoireData[]>(initialRepertoires)
  const [selectedRepertoireId, setSelectedRepertoireId] = useState<string | null>(initialRepertoireId || null)
  const [searchQuery, setSearchQuery] = useState('')
  const [filterType, setFilterType] = useState<'all' | 'with-lyrics' | 'instrumental'>('all')
  const [songToDelete, setSongToDelete] = useState<SerializedSong | null>(null)
  const [isNavigatingNewSong, setIsNavigatingNewSong] = useState(false)
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)

  const showToast = (message: string, type: 'success' | 'error' = 'success', duration = 3500) => {
    setToast({ message, type })
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev))
    }, duration)
  }

  const handleNewSong = (repertoireId?: string | null) => {
    if (isNavigatingNewSong) return
    setIsNavigatingNewSong(true)
    const targetUrl = repertoireId
      ? `/dashboard/songs/new?repertoireId=${encodeURIComponent(repertoireId)}`
      : '/dashboard/songs/new'
    router.push(targetUrl)
    setTimeout(() => {
      if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/dashboard/songs/new')) {
        window.location.assign(targetUrl)
      }
      setIsNavigatingNewSong(false)
    }, 600)
  }

  // Modales de Repertorios
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [repertoireToManage, setRepertoireToManage] = useState<RepertoireData | null>(null)
  const [songToAssign, setSongToAssign] = useState<SerializedSong | null>(null)

  useEffect(() => {
    setSongs(initialSongs)
  }, [initialSongs])

  useEffect(() => {
    if (initialRepertoires) {
      setRepertoires(initialRepertoires)
    }
  }, [initialRepertoires])

  // Repertorio actualmente seleccionado
  const selectedRepertoire = useMemo(() => {
    if (!selectedRepertoireId) return null
    return repertoires.find((r) => r.id === selectedRepertoireId) || null
  }, [repertoires, selectedRepertoireId])

  const processedSongs = useMemo(() => {
    return songs.map((song) => {
      const snippet = extractLyricsSnippet(song)
      return {
        ...song,
        snippet,
      }
    })
  }, [songs])

  // Filtrado y ordenamiento de canciones respetando el orden del repertorio
  const filteredSongs = useMemo(() => {
    let list: (ReturnType<typeof processedSongs[0]> & { repertoireOrder?: number })[] = []

    if (selectedRepertoire) {
      const songOrderMap = new Map<string, number>()
      selectedRepertoire.songs.forEach((rs) => {
        songOrderMap.set(rs.songId, rs.order)
      })

      list = processedSongs
        .filter((song) => songOrderMap.has(song.id))
        .map((song) => ({
          ...song,
          repertoireOrder: songOrderMap.get(song.id) ?? 0,
        }))
        .sort((a, b) => (a.repertoireOrder ?? 0) - (b.repertoireOrder ?? 0))
    } else {
      list = [...processedSongs]
    }

    return list.filter((song) => {
      const q = searchQuery.toLowerCase()
      const matchesSearch =
        song.title.toLowerCase().includes(q) ||
        (song.artist && song.artist.toLowerCase().includes(q)) ||
        (song.lyrics && song.lyrics.toLowerCase().includes(q)) ||
        (song.content && song.content.toLowerCase().includes(q)) ||
        (song.snippet.text && song.snippet.text.toLowerCase().includes(q))

      const matchesFilter =
        filterType === 'all' ||
        (filterType === 'with-lyrics' && song.snippet.hasLyrics) ||
        (filterType === 'instrumental' && !song.snippet.hasLyrics)

      return matchesSearch && matchesFilter
    })
  }, [processedSongs, selectedRepertoire, searchQuery, filterType])

  // Reordenar canción dentro de la carpeta activa con ↑ / ↓
  const handleMoveSongInRepertoire = async (songId: string, direction: 'up' | 'down') => {
    if (!selectedRepertoire) return
    const currentSongs = [...selectedRepertoire.songs]
    const currentIdx = currentSongs.findIndex((s) => s.songId === songId)
    if (currentIdx === -1) return
    const targetIdx = direction === 'up' ? currentIdx - 1 : currentIdx + 1
    if (targetIdx < 0 || targetIdx >= currentSongs.length) return

    const temp = currentSongs[currentIdx]
    currentSongs[currentIdx] = currentSongs[targetIdx]
    currentSongs[targetIdx] = temp

    const reordered = currentSongs.map((item, idx) => ({ ...item, order: idx }))
    const updatedRepertoire = { ...selectedRepertoire, songs: reordered }

    const previousRepertoires = repertoires

    setRepertoires((prev) =>
      prev.map((r) => (r.id === selectedRepertoire.id ? updatedRepertoire : r))
    )

    try {
      const res = await fetch(`/api/repertoires/${selectedRepertoire.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderedSongIds: reordered.map((s) => s.songId),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setRepertoires(previousRepertoires)
        showToast(data.error || 'No se pudo guardar el orden del repertorio', 'error')
        return
      }
      if (data.repertoire) {
        setRepertoires((prev) =>
          prev.map((r) => (r.id === selectedRepertoire.id ? data.repertoire : r))
        )
      }
      router.refresh()
    } catch (err) {
      console.error('Error reordering repertoire songs in lyrics:', err)
      setRepertoires(previousRepertoires)
      showToast('Error de conexión al reordenar canciones', 'error')
    }
  }

  // Asignar o desasignar canción de un repertorio
  const handleToggleSongInRepertoire = async (
    repertoireId: string,
    songId: string,
    willInclude: boolean
  ) => {
    try {
      const res = await fetch(`/api/repertoires/${repertoireId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          willInclude ? { addSongId: songId } : { removeSongId: songId }
        ),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.repertoire) {
        const msg = data.error || 'No se pudo actualizar la carpeta'
        showToast(msg, 'error')
        throw new Error(msg)
      }

      setRepertoires((prev) =>
        prev.map((r) => (r.id === repertoireId ? data.repertoire : r))
      )
      router.refresh()
      const targetRep = repertoires.find((r) => r.id === repertoireId)
      showToast(
        willInclude
          ? `Canción añadida a «${targetRep?.name || data.repertoire.name || 'Carpeta'}»`
          : `Canción retirada de «${targetRep?.name || data.repertoire.name || 'Carpeta'}»`,
        'success',
        3000
      )
    } catch (err: any) {
      console.error('Error toggling song in repertoire:', err)
      showToast(err?.message || 'Error al comunicarse con el servidor', 'error')
      throw err
    }
  }

  const handleRepertoireCreated = (newRep: RepertoireData) => {
    setRepertoires((prev) => [newRep, ...prev])
    setSelectedRepertoireId(newRep.id)
    router.refresh()
    showToast(`Carpeta «${newRep.name}» creada correctamente`)
  }

  const handleRepertoireUpdated = (updatedRep: RepertoireData) => {
    setRepertoires((prev) =>
      prev.map((r) => (r.id === updatedRep.id ? updatedRep : r))
    )
    router.refresh()
    showToast(`Carpeta «${updatedRep.name}» actualizada`)
  }

  const handleRepertoireDeleted = (deletedId: string) => {
    setRepertoires((prev) => prev.filter((r) => r.id !== deletedId))
    if (selectedRepertoireId === deletedId) {
      setSelectedRepertoireId(null)
    }
    router.refresh()
    showToast('Carpeta eliminada del repertorio')
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header con Tabs y Botones de Creación */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-gray-200 dark:border-gray-800">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-extrabold text-gray-900 dark:text-white tracking-tight">
              Canciones
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
              Modo Letras
            </span>
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
            Visualización y gestión de canciones con foco en texto, versos y carpetas de repertorio en vivo.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
          {/* Switcher de Vistas: Acordes vs Letras */}
          <div className="flex p-1 bg-gray-100 dark:bg-slate-800 rounded-lg border border-gray-200 dark:border-slate-700">
            <Link
              href="/dashboard/songs/chords"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-gray-600 dark:text-slate-400 hover:text-gray-900 dark:hover:text-white transition-colors"
            >
              <Music className="w-3.5 h-3.5" />
              <span>Acordes</span>
            </Link>
            <Link
              href="/dashboard/songs/lyrics"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-white dark:bg-slate-900 text-primary-600 dark:text-primary-400 shadow-sm"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Letras</span>
            </Link>
          </div>

          {/* Botón "+ Carpeta" */}
          {isAdmin && (
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 shadow-md shadow-indigo-900/20 border border-indigo-500 cursor-pointer transition-all active:scale-95"
              title="Crear nueva carpeta de repertorio"
            >
              <FolderPlus className="w-4 h-4" />
              <span>+ Carpeta</span>
            </button>
          )}

          {/* Botón "+ Nueva Canción" */}
          {isAdmin && (
            <button
              type="button"
              onClick={() => handleNewSong(selectedRepertoire?.id)}
              disabled={isNavigatingNewSong}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl font-bold text-xs sm:text-sm transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed bg-gradient-to-r from-primary-600 to-blue-600 text-white hover:shadow-lg hover:-translate-y-0.5 active:scale-95 px-4 py-2 shadow-md shadow-primary-900/20 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isNavigatingNewSong ? 'Abriendo...' : 'Nueva Canción'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Fila 1 de Filtros: Selector Horizontal de Carpetas / Repertorios (Setlists) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
            <Folder className="w-3.5 h-3.5 text-indigo-500" />
            <span>Repertorios / Carpetas:</span>
          </span>
          {selectedRepertoire && isAdmin && (
            <button
              type="button"
              onClick={() => setRepertoireToManage(selectedRepertoire)}
              className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Gestionar {selectedRepertoire.name}</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1.5 pt-0.5 scrollbar-none">
          {/* Opción 'Todas' */}
          <button
            type="button"
            onClick={() => setSelectedRepertoireId(null)}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer select-none ${
              selectedRepertoireId === null
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 shadow-md ring-2 ring-slate-800 dark:ring-slate-200'
                : 'bg-white dark:bg-slate-900 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-slate-800 hover:bg-gray-50 dark:hover:bg-slate-800'
            }`}
          >
            <span>📚 Todas</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                selectedRepertoireId === null
                  ? 'bg-slate-800 text-slate-200 dark:bg-slate-200 dark:text-slate-900'
                  : 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-gray-400'
              }`}
            >
              {songs.length}
            </span>
          </button>

          {/* Carpetas Creadas */}
          {repertoires.map((rep) => {
            const isSelected = selectedRepertoireId === rep.id
            return (
              <div key={rep.id} className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedRepertoireId(rep.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all select-none cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-900/30 ring-2 ring-indigo-400'
                      : 'bg-white dark:bg-slate-900 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-slate-800 hover:bg-gray-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>📂</span>
                  <span className="truncate max-w-[140px]">{rep.name}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                      isSelected
                        ? 'bg-indigo-700 text-indigo-100'
                        : 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-gray-400'
                    }`}
                  >
                    {rep.songs.length}
                  </span>
                </button>
              </div>
            )
          })}

          {repertoires.length === 0 && (
            <span className="text-xs text-gray-400 italic py-1 px-2">
              No hay carpetas creadas. Crea una con &quot;+ Carpeta&quot;.
            </span>
          )}
        </div>
      </div>

      {/* Fila 2: Filtros de Búsqueda y Estado */}
      <div className="flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por título, artista o texto dentro de la letra..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-slate-900 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-500 shadow-sm transition-all"
          />
        </div>

        {/* Filtros de Tipo de Letra */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
          <span className="text-xs font-medium text-gray-500 dark:text-gray-400 mr-1 flex items-center gap-1 shrink-0">
            <SlidersHorizontal className="w-3.5 h-3.5" /> Estado:
          </span>
          <button
            type="button"
            onClick={() => setFilterType('all')}
            className={`px-3 py-1 text-xs rounded-lg font-medium transition-all shrink-0 cursor-pointer ${
              filterType === 'all'
                ? 'bg-primary-600 text-white shadow-sm'
                : 'bg-white dark:bg-slate-800 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-700'
            }`}
          >
            Todas
          </button>
          <button
            type="button"
            onClick={() => setFilterType('with-lyrics')}
            className={`px-3 py-1 text-xs rounded-lg font-medium transition-all shrink-0 cursor-pointer ${
              filterType === 'with-lyrics'
                ? 'bg-primary-600 text-white shadow-sm'
                : 'bg-white dark:bg-slate-800 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-700'
            }`}
          >
            Con Letra
          </button>
          <button
            type="button"
            onClick={() => setFilterType('instrumental')}
            className={`px-3 py-1 text-xs rounded-lg font-medium transition-all shrink-0 cursor-pointer ${
              filterType === 'instrumental'
                ? 'bg-primary-600 text-white shadow-sm'
                : 'bg-white dark:bg-slate-800 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-700'
            }`}
          >
            Solo Instrumental
          </button>
        </div>
      </div>

      {/* Resumen de Conteo */}
      <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 px-1">
        <span>
          {selectedRepertoire ? (
            <span>
              Carpeta <strong className="text-indigo-600 dark:text-indigo-400">{selectedRepertoire.name}</strong>: Mostrando{' '}
              <strong className="text-gray-800 dark:text-gray-200">{filteredSongs.length}</strong> canciones en orden de concierto
            </span>
          ) : (
            <span>
              Mostrando <strong className="text-gray-800 dark:text-gray-200">{filteredSongs.length}</strong> de {songs.length} canciones
            </span>
          )}
        </span>
        {filterType !== 'all' && (
          <button
            onClick={() => setFilterType('all')}
            className="text-primary-600 dark:text-primary-400 hover:underline cursor-pointer"
          >
            Ver todas
          </button>
        )}
      </div>

      {/* Listado de Canciones con Énfasis en Letras */}
      {filteredSongs.length === 0 ? (
        <div className="text-center py-20 bg-white dark:bg-slate-900/60 rounded-2xl border border-dashed border-gray-300 dark:border-slate-800 p-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-purple-100 dark:bg-purple-950/60 flex items-center justify-center text-primary-600 dark:text-primary-400">
            <FileText className="w-8 h-8" />
          </div>
          <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
            No se encontraron letras
          </h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 max-w-md mx-auto mb-6">
            {selectedRepertoire
              ? `La carpeta «${selectedRepertoire.name}» aún no tiene canciones asignadas o no coinciden con la búsqueda.`
              : songs.length === 0
              ? 'Aún no hay canciones registradas en la biblioteca.'
              : 'No hay canciones que coincidan con el texto de búsqueda o el filtro seleccionado.'}
          </p>
          {selectedRepertoire ? (
            <div className="flex flex-wrap items-center justify-center gap-3">
              {isAdmin && (
                <>
                  <Button
                    variant="outline"
                    onClick={() => setRepertoireToManage(selectedRepertoire)}
                  >
                    <Plus className="w-4 h-4 mr-1.5" />
                    Añadir Canciones a {selectedRepertoire.name}
                  </Button>
                  <button
                    type="button"
                    onClick={() => handleNewSong(selectedRepertoire.id)}
                    disabled={isNavigatingNewSong}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg font-medium text-sm transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed bg-gradient-to-r from-primary-600 to-blue-600 text-white hover:shadow-lg hover:-translate-y-0.5 active:scale-95 px-4 py-2 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{isNavigatingNewSong ? 'Abriendo...' : `Nueva Canción en ${selectedRepertoire.name}`}</span>
                  </button>
                </>
              )}
            </div>
          ) : songs.length === 0 ? (
            isAdmin && (
              <button
                type="button"
                onClick={() => handleNewSong(null)}
                disabled={isNavigatingNewSong}
                className="inline-flex items-center justify-center gap-2 rounded-lg font-medium text-sm transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed bg-gradient-to-r from-primary-600 to-blue-600 text-white hover:shadow-lg hover:-translate-y-0.5 active:scale-95 px-4 py-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{isNavigatingNewSong ? 'Abriendo...' : 'Crear Primera Canción'}</span>
              </button>
            )
          ) : (
            <Button
              variant="outline"
              onClick={() => {
                setSearchQuery('')
                setFilterType('all')
                setSelectedRepertoireId(null)
              }}
            >
              Restablecer Filtros
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredSongs.map((song, songIndex) => {
            const thumbnailUrl = getYouTubeThumbnailUrl(song.youtubeUrl)
            const lyricsUrl = selectedRepertoireId
              ? `/dashboard/songs/lyrics/${song.id}?repertoireId=${selectedRepertoireId}`
              : `/dashboard/songs/lyrics/${song.id}`

            return (
              <div
                key={song.id}
                className="group relative bg-white dark:bg-slate-900 rounded-2xl border border-gray-200 dark:border-slate-800 p-5 shadow-sm hover:shadow-xl hover:border-purple-500/50 dark:hover:border-purple-500/40 transition-all duration-300 flex flex-col justify-between"
              >
                <div>
                  {/* Badge de Orden si estamos dentro de un Repertorio */}
                  {selectedRepertoire && (
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-indigo-100 dark:border-indigo-950/60">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-mono font-black bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/80">
                        #{songIndex + 1} en Concierto
                      </span>

                      {/* Botones de subir / bajar orden táctiles */}
                      {isAdmin && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleMoveSongInRepertoire(song.id, 'up')}
                            disabled={songIndex === 0}
                            className="p-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30 disabled:pointer-events-none text-slate-700 dark:text-slate-300 transition-colors"
                            title="Subir de posición en el concierto"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveSongInRepertoire(song.id, 'down')}
                            disabled={songIndex === filteredSongs.length - 1}
                            className="p-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30 disabled:pointer-events-none text-slate-700 dark:text-slate-300 transition-colors"
                            title="Bajar de posición en el concierto"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Miniatura de Video de YouTube (si tiene enlace válido) */}
                  {thumbnailUrl && (
                    <a
                      href={song.youtubeUrl!}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="block aspect-video w-full rounded-xl overflow-hidden mb-3 relative group/yt border border-gray-200 dark:border-slate-800 shadow-xs bg-slate-950 cursor-pointer"
                      title="Ver video en YouTube"
                    >
                      <img
                        src={thumbnailUrl}
                        alt={`Miniatura de ${song.title}`}
                        className="w-full h-full object-cover group-hover/yt:scale-105 transition-transform duration-300"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-black/20 group-hover/yt:bg-black/40 transition-colors flex items-center justify-center">
                        <div className="w-10 h-10 rounded-full bg-red-600/90 text-white flex items-center justify-center shadow-lg group-hover/yt:scale-110 group-hover/yt:bg-red-600 transition-all">
                          <Play className="w-4 h-4 fill-white ml-0.5" />
                        </div>
                      </div>
                      <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 backdrop-blur-xs text-[10px] font-bold text-white flex items-center gap-1 border border-white/10">
                        <Youtube className="w-3 h-3 text-red-500 fill-current" />
                        <span>YouTube</span>
                      </div>
                    </a>
                  )}

                  {/* Encabezado de la Tarjeta */}
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-2">
                      <div className="w-10 h-10 rounded-xl bg-purple-100 dark:bg-purple-950/70 border border-purple-200 dark:border-purple-800 flex items-center justify-center text-primary-600 dark:text-primary-400 shrink-0">
                        <Quote className="w-5 h-5" />
                      </div>
                      <div>
                        {song.snippet.hasLyrics ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                            <AlignLeft className="w-2.5 h-2.5" />
                            {song.snippet.linesCount} líneas
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-gray-100 dark:bg-slate-800 text-gray-500 dark:text-gray-400 border border-gray-200 dark:border-slate-700">
                            Instrumental
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {song.isFavorite && (
                        <span className="p-1 rounded-md text-amber-500 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60" title="Favorita">
                          <Star className="w-3.5 h-3.5 fill-amber-500" />
                        </span>
                      )}
                      {song.key && (
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-primary-50 dark:bg-primary-950/40 text-primary-700 dark:text-primary-300 border border-primary-200 dark:border-primary-800">
                          {song.key}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Título y Artista */}
                  <h3 className="font-bold text-lg text-gray-900 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400 transition-colors line-clamp-1">
                    {song.title}
                  </h3>
                  <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-3 line-clamp-1">
                    {song.artist || 'Artista no especificado'}
                  </p>

                  {/* Extracto de Letra (Lyric Snippet) */}
                  <div className="min-h-[84px] p-3 rounded-xl bg-gray-50 dark:bg-slate-950/60 border border-gray-100 dark:border-slate-800/80 mb-4">
                    {song.snippet.hasLyrics ? (
                      <p className="text-xs text-gray-600 dark:text-gray-300 italic whitespace-pre-line line-clamp-3 leading-relaxed font-serif">
                        &quot;{song.snippet.text}&quot;
                      </p>
                    ) : (
                      <div className="flex flex-col items-center justify-center py-3 text-center text-gray-400 dark:text-gray-500">
                        <Sparkles className="w-4 h-4 mb-1 opacity-60" />
                        <span className="text-[11px]">Sin letra registrada (Solo acordes)</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Barra Inferior de Acciones: Asignar a Repertorio + Ver Letra + Eliminar */}
                <div className="pt-3 border-t border-gray-100 dark:border-slate-800/60 flex items-center justify-between gap-2">
                  {/* Botón rápido "+ Repertorio" */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      setSongToAssign(song)
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-200 dark:border-indigo-800/60 transition-colors cursor-pointer"
                    title="Añadir o retirar de carpetas / repertorios"
                  >
                    <Folder className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                    <span className="hidden sm:inline">+</span>
                    <span>Repertorio</span>
                  </button>

                  <div className="flex items-center gap-1.5">
                    {/* Botón de eliminar solo disponible para el Administrador */}
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          e.preventDefault()
                          setSongToDelete(song)
                        }}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg transition-colors border border-transparent hover:border-red-200 dark:hover:border-red-800/50 cursor-pointer"
                        title="Eliminar canción"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}

                    <Link
                      href={lyricsUrl}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/50 hover:bg-purple-100 dark:hover:bg-purple-900/60 border border-purple-200/60 dark:border-purple-800/50 transition-colors"
                    >
                      <span>Ver Letra</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Modal de Crear Nueva Carpeta */}
      <CreateRepertoireModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        allSongs={songs}
        onRepertoireCreated={handleRepertoireCreated}
      />

      {/* Modal de Gestionar Carpeta Activa */}
      {repertoireToManage && (
        <ManageRepertoireModal
          isOpen={!!repertoireToManage}
          onClose={() => setRepertoireToManage(null)}
          repertoire={repertoireToManage}
          allSongs={songs}
          onRepertoireUpdated={handleRepertoireUpdated}
          onRepertoireDeleted={handleRepertoireDeleted}
        />
      )}

      {/* Modal de Asignar Canción a Repertorios */}
      {songToAssign && (
        <SongRepertoireModal
          isOpen={!!songToAssign}
          onClose={() => setSongToAssign(null)}
          song={songToAssign}
          repertoires={repertoires}
          onToggleSongInRepertoire={handleToggleSongInRepertoire}
          onOpenCreateRepertoire={() => setIsCreateModalOpen(true)}
        />
      )}

      {/* Modal de Confirmación de Eliminación */}
      <DeleteSongModal
        isOpen={!!songToDelete}
        song={songToDelete}
        onClose={() => setSongToDelete(null)}
        onSuccess={(deletedId, title) => {
          setSongs((prev) => prev.filter((s) => s.id !== deletedId))
          setRepertoires((prev) =>
            prev.map((r) => ({
              ...r,
              songs: r.songs.filter((rs) => rs.songId !== deletedId),
            }))
          )
          router.refresh()
          showToast(`Canción «${title}» eliminada correctamente`)
        }}
      />

      {/* Notificación Toast Flotante */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-2xl border text-xs font-semibold animate-in slide-in-from-bottom duration-200 ${
            toast.type === 'error'
              ? 'bg-rose-600 text-white border-rose-500'
              : 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-slate-800 dark:border-slate-200'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-white shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 dark:text-emerald-600 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  )
}
