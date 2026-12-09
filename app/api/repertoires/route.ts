import { NextRequest, NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { isServerAdmin, getAdminUserId } from '@/lib/admin-auth'
import { ensureRepertoiresTables } from '@/lib/db/ensureRepertoiresTables'

export const dynamic = 'force-dynamic'

/**
 * GET /api/repertoires
 * Devuelve todos los repertorios ordenados por updatedAt desc con sus canciones en orden asc.
 */
export async function GET(req: NextRequest) {
  try {
    await ensureRepertoiresTables()

    const repertoires = await prisma.repertoire.findMany({
      orderBy: { updatedAt: 'desc' },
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

    return NextResponse.json(
      { repertoires },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        },
      }
    )
  } catch (error) {
    console.error('Error fetching repertoires:', error)
    return NextResponse.json({ error: 'Failed to fetch repertoires' }, { status: 500 })
  }
}

/**
 * POST /api/repertoires
 * Crea una nueva carpeta/repertorio con canciones iniciales opcionales.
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
    const { name, description, color, eventDate, songIds } = body

    if (!name || typeof name !== 'string' || !name.trim()) {
      return NextResponse.json({ error: 'El nombre del repertorio es obligatorio' }, { status: 400 })
    }

    await ensureRepertoiresTables()

    let validSongIds: string[] = []
    if (Array.isArray(songIds) && songIds.length > 0) {
      const uniqueIds = Array.from(
        new Set(
          songIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
        )
      )
      if (uniqueIds.length > 0) {
        const existingSongs = await prisma.song.findMany({
          where: { id: { in: uniqueIds } },
          select: { id: true },
        })
        const validSet = new Set(existingSongs.map((s) => s.id))
        validSongIds = uniqueIds.filter((id) => validSet.has(id))
      }
    }

    const repertoire = await prisma.repertoire.create({
      data: {
        name: name.trim(),
        description: description?.trim() || null,
        color: color || 'indigo',
        eventDate: eventDate ? new Date(eventDate) : null,
        userId: adminUserId,
        songs: validSongIds.length > 0
          ? {
              create: validSongIds.map((songId: string, index: number) => ({
                songId,
                order: index,
              })),
            }
          : undefined,
      },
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

    return NextResponse.json({ repertoire }, { status: 201 })
  } catch (error) {
    console.error('Error creating repertoire:', error)
    return NextResponse.json({ error: 'Failed to create repertoire' }, { status: 500 })
  }
}
