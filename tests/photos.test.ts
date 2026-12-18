import { afterEach, expect, test, vi } from 'vitest'
import { driveFileId, fetchPhoto, fitSize, photoUrl } from '../src/lib/photos'

test('finds the file id in the usual Google Drive link shapes', () => {
  expect(driveFileId('https://drive.google.com/file/d/1AbC-d_9/view?usp=sharing')).toBe('1AbC-d_9')
  expect(driveFileId('https://drive.google.com/open?id=1AbC-d_9')).toBe('1AbC-d_9')
  expect(driveFileId('https://drive.google.com/uc?export=view&id=1AbC-d_9')).toBe('1AbC-d_9')
  expect(driveFileId('https://example.com/ravi.jpg')).toBeNull()
})

test('Drive links become a direct image address; other links stay as they are', () => {
  // Not drive.google.com/thumbnail: browsers may not read from it.
  expect(photoUrl('https://drive.google.com/open?id=XYZ')).toBe('https://lh3.googleusercontent.com/d/XYZ=w800')
  expect(photoUrl('https://example.com/ravi.jpg')).toBe('https://example.com/ravi.jpg')
})

test('fitSize shrinks the longest side to the limit and never enlarges', () => {
  expect(fitSize(1200, 800)).toEqual({ w: 400, h: 267 })
  expect(fitSize(800, 1200)).toEqual({ w: 267, h: 400 })
  expect(fitSize(300, 200)).toEqual({ w: 300, h: 200 })
})

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

test('waits and tries again when Google says there are too many requests', async () => {
  vi.useFakeTimers()
  const photo = new Response(new Blob(['x'], { type: 'image/jpeg' }))
  const fetch = vi.fn().mockResolvedValueOnce(new Response('', { status: 429 })).mockResolvedValueOnce(photo)
  vi.stubGlobal('fetch', fetch)
  vi.stubGlobal('createImageBitmap', async () => ({ width: 10, height: 10 }))
  const result = fetchPhoto('https://drive.google.com/open?id=XYZ')
  await vi.runAllTimersAsync()
  expect((await result).type).toBe('image/jpeg')
  expect(fetch).toHaveBeenCalledTimes(2)
})
