const MAX_SIDE = 400
const SMALL_ENOUGH = 100_000 // bytes

export function driveFileId(url: string): string | null {
  if (!/drive\.google\.com|docs\.google\.com/.test(url)) return null
  return url.match(/\/d\/([\w-]+)/)?.[1] ?? url.match(/[?&]id=([\w-]+)/)?.[1] ?? null
}

/** Address the browser can download the image from. Drive's thumbnail endpoint serves the image itself. */
export function photoUrl(link: string): string {
  const id = driveFileId(link.trim())
  return id ? `https://drive.google.com/thumbnail?id=${id}&sz=w800` : link.trim()
}

export function fitSize(w: number, h: number, max = MAX_SIDE): { w: number; h: number } {
  const scale = Math.min(1, max / Math.max(w, h))
  return { w: Math.round(w * scale), h: Math.round(h * scale) }
}

/** Shrinks a photo to at most `max` px on its longest side as JPEG; small photos are kept as they are. */
export async function compress(blob: Blob, max = MAX_SIDE, quality = 0.8): Promise<Blob> {
  const image = await createImageBitmap(blob)
  const { w, h } = fitSize(image.width, image.height, max)
  if (blob.size <= SMALL_ENOUGH && w === image.width) return blob

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  canvas.getContext('2d')!.drawImage(image, 0, 0, w, h)
  image.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('compress'))), 'image/jpeg', quality))
}

/** Downloads and compresses one photo; throws when the link does not give an image. */
export async function fetchPhoto(link: string): Promise<Blob> {
  const res = await fetch(photoUrl(link))
  const blob = await res.blob()
  if (!res.ok || !blob.type.startsWith('image/')) throw new Error('notAnImage')
  return compress(blob)
}
