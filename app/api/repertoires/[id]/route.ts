import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { isServerAdmin } from '@/lib/admin-auth'
import { ensureRepertoiresTables } from '@/lib/db/ensureRepertoiresTables'

export const dynamic = 'force-dynamic'

/**
 * GET /api/repertoires/[id]
 */
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await ensureRepertoiresTables()

    const repertoire = await prisma.repertoire.findUnique({
      where: { id: params.id },
      include: {
        _count: {
          select: { songs: true },
        },
        songs: {
          orderBy: { order: 'asc' },
          include: {
            song: {
              select: {
                id: true,
                title: true,
                artist: true,
                key: true,
                tempo: true,
                timeSignature: true,
                youtubeUrl: true,
                isFavorite: true,
                createdAt: true,
                updatedAt: true,
              },
            },
          },
        },
      },
    })

    if (!repertoire) {
      return NextResponse.json({ error: 'Repertorio no encontrado' }, { status: 404 })
    }

    return NextResponse.json({ repertoire })
  } catch (error) {
    console.error('Error fetching repertoire:', error)
    return NextResponse.json({ error: 'Failed to fetch repertoire' }, { status: 500 })
  }
}

/**
 * PATCH /api/repertoires/[id]
 * Permite editar metadatos, agregar canción, quitar canción o reordenar canciones.
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const isAdmin = await isServerAdmin()
    if (!isAdmin) {
      return NextResponse.json(
        { error: 'Prohibido: se requieren permisos de administrador' },
        { status: 403 }
      )
    }

    const body = await req.json()
    const { name, description, color, eventDate, addSongId, removeSongId, orderedSongIds, songIds } = body
    const repertoireId = params.id

    await ensureRepertoiresTables()

    const existing = await prisma.repertoire.findUnique({
      where: { id: repertoireId },
      include: { songs: { select: { songId: true, order: true } } },
    })

    if (!existing) {
      return NextResponse.json({ error: 'Repertorio no encontrado' }, { status: 404 })
    }

    // 1. Añadir canción si se especificó addSongId
    if (addSongId && typeof addSongId === 'string') {
      const trimmedSongId = addSongId.trim()
      const songExists = await prisma.song.findUnique({
        where: { id: trimmedSongId },
        select: { id: true },
      })
      if (!songExists) {
        return NextResponse.json({ error: 'La canción seleccionada no existe' }, { status: 404 })
      }
      const maxOrder = existing.songs.length > 0
        ? Math.max(...existing.songs.map((s) => s.order))
        : -1
      await prisma.repertoireSong.upsert({
        where: {
          repertoireId_songId: {
            repertoireId,
            songId: trimmedSongId,
          },
        },
        create: {
          repertoireId,
          songId: trimmedSongId,
          order: maxOrder + 1,
        },
        update: {},
      })
    }

    // 2. Quitar canción si se especificó removeSongId
    if (removeSongId && typeof removeSongId === 'string') {
      await prisma.repertoireSong.deleteMany({
        where: {
          repertoireId,
          songId: removeSongId,
        },
      })
    }

    // 3. Sincronizar lista completa y orden de canciones si se especificó orderedSongIds o songIds
    const targetSongIds = Array.isArray(orderedSongIds)
      ? orderedSongIds
      : Array.isArray(songIds)
        ? songIds
        : null

    if (targetSongIds !== null) {
      const uniqueSongIds = Array.from(
        new Set(
          targetSongIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
        )
      )

      if (uniqueSongIds.length > 0) {
        const existingSongs = await prisma.song.findMany({
          where: { id: { in: uniqueSongIds } },
          select: { id: true },
        })
        const validSet = new Set(existingSongs.map((s) => s.id))
        const filteredValidIds = uniqueSongIds.filter((id) => validSet.has(id))

        if (filteredValidIds.length > 0) {
          await prisma.$transaction([
            prisma.repertoireSong.deleteMany({
              where: {
                repertoireId,
                songId: { notIn: filteredValidIds },
              },
            }),
            ...filteredValidIds.map((sId: string, idx: number) =>
              prisma.repertoireSong.upsert({
                where: {
                  repertoireId_songId: {
                    repertoireId,
                    songId: sId,
                  },
                },
                create: {
                  repertoireId,
                  songId: sId,
                  order: idx,
                },
                update: {
                  order: idx,
                },
              })
            ),
          ])
        } else {
          await prisma.repertoireSong.deleteMany({
            where: { repertoireId },
          })
        }
      } else {
        await prisma.repertoireSong.deleteMany({
          where: { repertoireId },
        })
      }
    }

    // 4. Actualizar metadatos si vienen en el body (siempre refresca updatedAt)
    const updateData: any = {
      updatedAt: new Date(),
    }
    if (name !== undefined) {
      if (typeof name !== 'string' || !name.trim()) {
        return NextResponse.json({ error: 'El nombre del repertorio es obligatorio' }, { status: 400 })
      }
      updateData.name = name.trim()
    }
    if (description !== undefined) updateData.description = description?.trim() || null
    if (color !== undefined) updateData.color = color
    if (eventDate !== undefined) updateData.eventDate = eventDate ? new Date(eventDate) : null

    const updated = await prisma.repertoire.update({
      where: { id: repertoireId },
      data: updateData,
      include: {
        _count: {
          select: { songs: true },
        },
        songs: {
          orderBy: { order: 'asc' },
          include: {
            song: {
              select: {
                id: true,
                title: true,
                artist: true,
                key: true,
                tempo: true,
                timeSignature: true,
                youtubeUrl: true,
                isFavorite: true,
              },
            },
          },
        },
      },
    })

    revalidatePath('/dashboard/songs')
    revalidatePath('/dashboard/songs/chords')
    revalidatePath('/dashboard/songs/lyrics')

    return NextResponse.json({ repertoire: updated })
  } catch (error) {
    console.error('Error updating repertoire:', error)
    return NextResponse.json({ error: 'Failed to update repertoire' }, { status: 500 })
  }
}

/**
 * DELETE /api/repertoires/[id]
 * Elimina el repertorio sin borrar las canciones de la biblioteca.
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const isAdmin = await isServerAdmin()
    if (!isAdmin) {
      return NextResponse.json(
        { error: 'Prohibido: se requieren permisos de administrador' },
        { status: 403 }
      )
    }

    await ensureRepertoiresTables()

    await prisma.repertoire.delete({
      where: { id: params.id },
    })

    revalidatePath('/dashboard/songs')
    revalidatePath('/dashboard/songs/chords')
    revalidatePath('/dashboard/songs/lyrics')

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting repertoire:', error)
    return NextResponse.json({ error: 'Failed to delete repertoire' }, { status: 500 })
  }
}
