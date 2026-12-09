export interface RepertoireSongItem {
  id: string
  repertoireId: string
  songId: string
  order: number
  createdAt?: string
  song: {
    id: string
    title: string
    artist: string | null
    key: string | null
    tempo: number | null
    timeSignature: string | null
    youtubeUrl?: string | null
    isFavorite?: boolean
  }
}

export interface RepertoireData {
  id: string
  name: string
  description: string | null
  eventDate?: string | null
  color: string
  userId?: string | null
  songs: RepertoireSongItem[]
  _count?: {
    songs: number
  }
  createdAt?: string
  updatedAt?: string
}

export interface RepertoireContextSong {
  songId: string
  order: number
  title: string
  artist: string | null
  key: string | null
}

export interface RepertoireContextData {
  id: string
  name: string
  color: string
  songs: RepertoireContextSong[]
}

