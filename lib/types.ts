export interface MoodOption {
  id: string;
  label: string;
  emoji: string;
  color: string;
}

export const MOODS: MoodOption[] = [
  { id: 'calm', label: 'Calm', emoji: '😌', color: '#6E9A8B' },
  { id: 'happy', label: 'Happy', emoji: '😊', color: '#D49A3A' },
  { id: 'grateful', label: 'Grateful', emoji: '🙏', color: '#B4693A' },
  { id: 'energized', label: 'Energized', emoji: '✨', color: '#C97B4B' },
  { id: 'reflective', label: 'Reflective', emoji: '🌿', color: '#5E807F' },
  { id: 'tired', label: 'Tired', emoji: '😴', color: '#7D7484' },
  { id: 'stressed', label: 'Stressed', emoji: '😮‍💨', color: '#B56357' },
  { id: 'sad', label: 'Sad', emoji: '🌧️', color: '#6A7B93' },
];

export function getMoodById(id?: string | null): MoodOption | undefined {
  if (!id) return undefined;
  return MOODS.find((m) => m.id === id);
}

export interface StoredImageMetadata {
  publicId: string;
  folder: string;
  format: string;
  width: number;
  height: number;
  createdAt: string;
}

export interface SignedImageDTO extends StoredImageMetadata {
  thumbnailUrl: string;
  fullUrl: string;
}

export interface JournalEntryDTO {
  date: string;
  title: string;
  content: string;
  mood: string;
  tags: string[];
  images: SignedImageDTO[];
  createdAt: string | null;
  updatedAt: string | null;
}

export interface CalendarDaySummary {
  date: string;
  title: string;
  mood: string;
  tags: string[];
  snippet: string;
  imageCount: number;
  updatedAt: string;
}

export interface SearchResultDTO {
  date: string;
  title: string;
  mood: string;
  tags: string[];
  snippet: string;
  imageCount: number;
  thumbnailUrl: string | null;
  matchType: 'text' | 'partial' | 'date';
  updatedAt: string;
}

export interface JournalStatsDTO {
  totalEntries: number;
  totalPhotos: number;
  totalTags: number;
  currentStreak: number;
  firstEntryDate: string | null;
  lastEntryDate: string | null;
}
