'use server'

import { prisma } from '@/lib/prisma'
import { revalidatePath } from 'next/cache'
import {
  SongInputSchema,
  UpdateSongSchema,
  type SongInput,
  type UpdateSongInput,
} from '@/lib/validations/song'
import { parseChords, detectKey } from '@/lib/chord-parser'
import { isServerAdmin, getAdminUserId } from '@/lib/admin-auth'
import { ensureRepertoiresTables } from '@/lib/db/ensureRepertoiresTables'

/**
 * Server Action para crear una nueva canción con secciones e instrumentos validados.
 */
export async function createSongAction(rawData: SongInput) {
  const isAdmin = await isServerAdmin()
  if (!isAdmin) {
    throw new Error('No autorizado: se requieren permisos de administrador')
  }

  const userId = await getAdminUserId()

  // Validación rigurosa con Zod (asegura que cada sección contenga instruments: string[])
  const data = SongInputSchema.parse(rawData)
  const targetRepertoireId = (data.repertoireId || data.folderId || '').trim() || null

  let targetRepertoire: { id: string; songs: { order: number }[] } | null = null
  if (targetRepertoireId) {
    await ensureRepertoiresTables()
    targetRepertoire = await prisma.repertoire.findUnique({
      where: { id: targetRepertoireId },
      include: { songs: { select: { order: true } } },
    })
    if (!targetRepertoire) {
      throw new Error('La carpeta o repertorio seleccionado no existe')
    }
  }

  // Generar letras y acordes por defecto si no vienen especificados
  const rawContent = data.content || data.lyrics || ''
  const parsedChords = rawContent ? parseChords(rawContent) : []
  const detectedKey = parsedChords.length > 0 ? detectKey(parsedChords) : 'C'

  const chordsValue = data.chords
    ? typeof data.chords === 'string'
      ? data.chords
      : JSON.stringify(data.chords)
    : JSON.stringify(parsedChords)

  const song = await prisma.song.create({
    data: {
      title: data.title,
      artist: data.artist || '',
      content: data.content || data.lyrics || '',
      lyrics: data.lyrics || '',
      chords: chordsValue,
      key: data.key || detectedKey || 'C',
      timeSignature: data.timeSignature || '4/4',
      tempo: data.tempo ?? 120,
      youtubeUrl: data.youtubeUrl || null,
      genre: data.genre || null,
      instruments: data.instruments ?? [],
      // Persistencia completa del array de secciones con sus respectivos instruments: string[]
      sections: (data.sections as any) ?? [],
      tags: data.tags || [],
      isFavorite: data.isFavorite ?? false,
      userId,
    },
  })

  if (targetRepertoireId && targetRepertoire) {
    const maxOrder = targetRepertoire.songs.length > 0
      ? Math.max(...targetRepertoire.songs.map((s) => s.order))
      : -1
    await prisma.repertoireSong.upsert({
      where: {
        repertoireId_songId: {
          repertoireId: targetRepertoireId,
          songId: song.id,
        },
      },
      create: {
        repertoireId: targetRepertoireId,
        songId: song.id,
        order: maxOrder + 1,
      },
      update: {},
    })
  }

  revalidatePath('/dashboard/songs')
  revalidatePath('/dashboard/songs/chords')
  revalidatePath('/dashboard/songs/lyrics')
  return { success: true, song }
}

/**
 * Server Action para actualizar una canción existente preservando el array de instrumentos por sección.
 */
export async function updateSongAction(id: string, rawData: UpdateSongInput) {
  const isAdmin = await isServerAdmin()
  if (!isAdmin) {
    throw new Error('No autorizado: se requieren permisos de administrador')
  }

  // Verificar que la canción exista
  const existingSong = await prisma.song.findUnique({
    where: { id },
  })
  if (!existingSong) {
    throw new Error('Canción no encontrada')
  }

  // Validar campos parciales con Zod
  const data = UpdateSongSchema.parse(rawData)

  const updatePayload: Record<string, any> = {}

  if (data.title !== undefined) updatePayload.title = data.title
  if (data.artist !== undefined) updatePayload.artist = data.artist
  if (data.content !== undefined) updatePayload.content = data.content
  if (data.lyrics !== undefined) updatePayload.lyrics = data.lyrics
  if (data.key !== undefined) updatePayload.key = data.key
  if (data.timeSignature !== undefined) updatePayload.timeSignature = data.timeSignature
  if (data.tempo !== undefined) updatePayload.tempo = data.tempo
  if (data.youtubeUrl !== undefined) updatePayload.youtubeUrl = data.youtubeUrl
  if (data.genre !== undefined) updatePayload.genre = data.genre
  if (data.instruments !== undefined) updatePayload.instruments = data.instruments
  // Actualizar secciones garantizando el array de instrumentos
  if (data.sections !== undefined) updatePayload.sections = data.sections
  if (data.tags !== undefined) updatePayload.tags = data.tags
  if (data.isFavorite !== undefined) updatePayload.isFavorite = data.isFavorite

  const updatedSong = await prisma.song.update({
    where: { id },
    data: updatePayload,
  })

  revalidatePath('/dashboard/songs')
  revalidatePath('/dashboard/songs/chords')
  revalidatePath('/dashboard/songs/lyrics')
  revalidatePath('/dashboard/songs/drums')
  revalidatePath(`/dashboard/songs/${id}`)
  revalidatePath(`/dashboard/songs/chords/${id}`)
  revalidatePath(`/dashboard/songs/lyrics/${id}`)
  revalidatePath(`/dashboard/songs/drums/${id}`)

  return { success: true, song: updatedSong }
}

/**
 * Server Action para guardar o actualizar (upsert) una canción.
 */
export async function upsertSongAction(payload: SongInput & { id?: string }) {
  if (payload.id) {
    const { id, ...data } = payload
    return updateSongAction(id, data)
  }
  return createSongAction(payload)
}

/**
 * Server Action para eliminar una canción de la base de datos de forma permanente.
 */
export async function deleteSongAction(id: string) {
  const isAdmin = await isServerAdmin()
  if (!isAdmin) {
    throw new Error('No autorizado: se requieren permisos de administrador')
  }

  const existingSong = await prisma.song.findUnique({
    where: { id },
  })
  if (!existingSong) {
    throw new Error('Canción no encontrada')
  }

  await prisma.song.delete({
    where: { id },
  })

  revalidatePath('/dashboard/songs')
  revalidatePath('/dashboard/songs/chords')
  revalidatePath('/dashboard/songs/lyrics')

  return { success: true }
}


