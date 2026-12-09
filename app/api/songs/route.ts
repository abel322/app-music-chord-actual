import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'
import { parseChords, detectKey } from '@/lib/chord-parser'
import { SongInputSchema } from '@/lib/validations/song'
import { isServerAdmin, getAdminUserId } from '@/lib/admin-auth'
import { ensureRepertoiresTables } from '@/lib/db/ensureRepertoiresTables'

export const dynamic = 'force-dynamic'

/**
 * GET /api/songs: Público para cualquier visitante
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const userId = searchParams.get('userId')
    const search = searchParams.get('search')
    const filterFolderId = searchParams.get('repertoireId') || searchParams.get('folderId')

    await ensureRepertoiresTables()

    const songs = await prisma.song.findMany({
      where: {
        ...(userId ? { userId } : {}),
        ...(filterFolderId ? { repertoires: { some: { repertoireId: filterFolderId } } } : {}),
        ...(search && {
          OR: [
            { title: { contains: search, mode: 'insensitive' } },
            { artist: { contains: search, mode: 'insensitive' } },
          ],
        }),
      },
      include: {
        repertoires: {
          select: { repertoireId: true, order: true },
          orderBy: { order: 'asc' },
        },
      },
      orderBy: { updatedAt: 'desc' },
    })

    const formattedSongs = songs.map((s) => ({
      ...s,
      folderId: s.repertoires?.[0]?.repertoireId ?? null,
      repertoireIds: s.repertoires.map((r) => r.repertoireId),
    }))

    return NextResponse.json({ songs: formattedSongs })
  } catch (error) {
    console.error('Error fetching songs:', error)
    return NextResponse.json({ error: 'Failed to fetch songs' }, { status: 500 })
  }
}

/**
 * POST /api/songs: Protegido exclusivamente para el Administrador
 */
export async function POST(req: NextRequest) {
  try {
    const isAdmin = await isServerAdmin()
    if (!isAdmin) {
      return NextResponse.json(
        { error: 'Prohibido: se requieren permisos de administrador' },
        { status: 403 }
      )
    }

    const adminUserId = await getAdminUserId()

    const body = await req.json()
    const data = SongInputSchema.parse(body)
    const targetRepertoireId = (data.repertoireId || data.folderId || '').trim() || null

    let targetRepertoire: { id: string; songs: { order: number }[] } | null = null
    if (targetRepertoireId) {
      await ensureRepertoiresTables()
      targetRepertoire = await prisma.repertoire.findUnique({
        where: { id: targetRepertoireId },
        include: { songs: { select: { order: true } } },
      })
      if (!targetRepertoire) {
        return NextResponse.json({ error: 'La carpeta o repertorio seleccionado no existe' }, { status: 404 })
      }
    }

    const rawText = data.content || data.lyrics || ''
    const parsedChords = rawText ? parseChords(rawText) : []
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
        instruments: data.instruments !== undefined ? (data.instruments as any) : undefined,
        sections: data.sections !== undefined ? (data.sections as any) : undefined,
        tags: data.tags || [],
        isFavorite: data.isFavorite ?? false,
        userId: adminUserId,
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

    return NextResponse.json(
      {
        song: {
          ...song,
          folderId: targetRepertoireId,
          repertoireIds: targetRepertoireId ? [targetRepertoireId] : [],
        },
      },
      { status: 201 }
    )
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors }, { status: 400 })
    }
    console.error('Error creating song:', error)
    return NextResponse.json({ error: 'Failed to create song' }, { status: 500 })
  }
}
