import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { UpdateSongSchema } from '@/lib/validations/song'
import { z } from 'zod'
import { isServerAdmin } from '@/lib/admin-auth'
import { ensureRepertoiresTables } from '@/lib/db/ensureRepertoiresTables'

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const song = await prisma.song.findUnique({
      where: { id: params.id },
    })

    if (!song) {
      return NextResponse.json({ error: 'Song not found' }, { status: 404 })
    }

    return NextResponse.json({ song })
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch song' }, { status: 500 })
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await req.json()
    const validatedData = UpdateSongSchema.parse(body)
    const { repertoireId, folderId, ...songUpdateData } = validatedData

    const isAdmin = await isServerAdmin()
    const isTempoOnly = Object.keys(body).length === 1 && 'tempo' in body

    if (!isAdmin && !isTempoOnly) {
      return NextResponse.json(
        { error: 'Prohibido: se requieren permisos de administrador' },
        { status: 403 }
      )
    }

    const existingSong = await prisma.song.findUnique({
      where: { id: params.id },
      select: { id: true },
    })

    if (!existingSong) {
      return NextResponse.json({ error: 'Canción no encontrada' }, { status: 404 })
    }

    const hasFolderField = 'repertoireId' in body || 'folderId' in body
    const rawFolder = 'repertoireId' in body ? repertoireId : folderId
    const targetFolderId = typeof rawFolder === 'string' && rawFolder.trim() ? rawFolder.trim() : null

    if (hasFolderField) {
      await ensureRepertoiresTables()
      if (targetFolderId) {
        const rep = await prisma.repertoire.findUnique({
          where: { id: targetFolderId },
          include: { songs: { select: { order: true } } },
        })
        if (!rep) {
          return NextResponse.json({ error: 'Carpeta o repertorio no encontrado' }, { status: 404 })
        }
        const maxOrder = rep.songs.length > 0 ? Math.max(...rep.songs.map((s) => s.order)) : -1
        await prisma.repertoireSong.upsert({
          where: {
            repertoireId_songId: {
              repertoireId: targetFolderId,
              songId: params.id,
            },
          },
          create: {
            repertoireId: targetFolderId,
            songId: params.id,
            order: maxOrder + 1,
          },
          update: {},
        })
      } else {
        await prisma.repertoireSong.deleteMany({
          where: { songId: params.id },
        })
      }
    }

    const song = Object.keys(songUpdateData).length > 0
      ? await prisma.song.update({
          where: { id: params.id },
          data: songUpdateData as any,
          include: {
            repertoires: {
              select: { repertoireId: true, order: true },
              orderBy: { order: 'asc' },
            },
          },
        })
      : await prisma.song.findUniqueOrThrow({
          where: { id: params.id },
          include: {
            repertoires: {
              select: { repertoireId: true, order: true },
              orderBy: { order: 'asc' },
            },
          },
        })

    const repertoireIds = song.repertoires.map((r) => r.repertoireId)

    // Revalidar rutas para sincronizar Lead Sheet y Visor de Letras inmediatamente
    revalidatePath('/dashboard/songs')
    revalidatePath('/dashboard/songs/chords')
    revalidatePath('/dashboard/songs/lyrics')
    revalidatePath(`/dashboard/songs/${params.id}`)
    revalidatePath(`/dashboard/songs/chords/${params.id}`)
    revalidatePath(`/dashboard/songs/lyrics/${params.id}`)

    return NextResponse.json({
      song: {
        ...song,
        folderId: repertoireIds[0] ?? null,
        repertoireIds,
      },
    })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors }, { status: 400 })
    }
    console.error('Error updating song:', error)
    return NextResponse.json({ error: 'Failed to update song' }, { status: 500 })
  }
}

export const PATCH = PUT

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const isAdmin = await isServerAdmin()
  if (!isAdmin) {
    return NextResponse.json(
      { error: 'Prohibido: se requieren permisos de administrador' },
      { status: 403 }
    )
  }

  try {
    await prisma.song.delete({
      where: { id: params.id },
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    return NextResponse.json({ error: 'Failed to delete song' }, { status: 500 })
  }
}

