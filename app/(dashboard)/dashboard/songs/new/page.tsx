import { getAdminSession } from '@/lib/admin-auth'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { ensureRepertoiresTables } from '@/lib/db/ensureRepertoiresTables'
import { LeadSheetBuilder } from '@/components/songs/LeadSheetBuilder'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Nueva Canción • Lead Sheet | MusicChord',
  description: 'Crear una nueva canción con estructura de compases, divisiones de tiempo y progresiones armónicas.',
}

export default async function NewSongPage({
  searchParams,
}: {
  searchParams?: { repertoireId?: string; folderId?: string }
}) {
  const { isAdmin } = await getAdminSession()

  if (!isAdmin) {
    redirect('/dashboard/songs/chords')
  }

  let repertoires: { id: string; name: string; color: string }[] = []
  try {
    await ensureRepertoiresTables()
    repertoires = await prisma.repertoire.findMany({
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        name: true,
        color: true,
      },
    })
  } catch (err) {
    console.error('Error loading repertoires in NewSongPage:', err)
  }

  const initialRepertoireId = searchParams?.repertoireId || searchParams?.folderId || ''

  return (
    <LeadSheetBuilder
      repertoires={repertoires}
      initialRepertoireId={initialRepertoireId}
    />
  )
}
