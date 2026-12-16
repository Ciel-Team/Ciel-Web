export interface LocalIdentity {
  name: string;
  avatar: string | null;
}

const KEY = 'ciel:identity';
export const NAME_LIMIT = 40;

export function readIdentity(): LocalIdentity {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<LocalIdentity> | null;
    return { name: typeof saved?.name === 'string' ? saved.name.slice(0, NAME_LIMIT) : '', avatar: typeof saved?.avatar === 'string' ? saved.avatar : null };
  } catch {
    return { name: '', avatar: null };
  }
}

export function saveIdentity(identity: LocalIdentity): void {
  localStorage.setItem(KEY, JSON.stringify(identity));
}

/** Decode and resize a selected photo before storing or sending it. */
export async function photoData(file: File): Promise<string> {
  if (!file.type.startsWith('image/') || file.size > 20 * 1024 * 1024) throw new Error('Choose an image smaller than 20 MB.');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    if (!side) throw new Error('Could not read that photo.');
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not read that photo.');
    context.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, 256, 256);
    for (const quality of [0.8, 0.65, 0.5, 0.35]) {
      const data = canvas.toDataURL('image/jpeg', quality);
      if (data.startsWith('data:image/jpeg;base64,') && data.length <= 64 * 1024) return data;
    }
    throw new Error('That photo could not be compressed enough.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
