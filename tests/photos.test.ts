import { expect, test } from 'vitest'
import { driveFileId, fitSize, photoUrl } from '../src/lib/photos'

test('finds the file id in the usual Google Drive link shapes', () => {
  expect(driveFileId('https://drive.google.com/file/d/1AbC-d_9/view?usp=sharing')).toBe('1AbC-d_9')
  expect(driveFileId('https://drive.google.com/open?id=1AbC-d_9')).toBe('1AbC-d_9')
  expect(driveFileId('https://drive.google.com/uc?export=view&id=1AbC-d_9')).toBe('1AbC-d_9')
  expect(driveFileId('https://example.com/ravi.jpg')).toBeNull()
})

test('Drive links become a direct image address; other links stay as they are', () => {
  expect(photoUrl('https://drive.google.com/file/d/XYZ/view')).toContain('XYZ')
  expect(photoUrl('https://drive.google.com/file/d/XYZ/view')).not.toContain('/view')
  expect(photoUrl('https://example.com/ravi.jpg')).toBe('https://example.com/ravi.jpg')
})

test('fitSize shrinks the longest side to the limit and never enlarges', () => {
  expect(fitSize(1200, 800)).toEqual({ w: 400, h: 267 })
  expect(fitSize(800, 1200)).toEqual({ w: 267, h: 400 })
  expect(fitSize(300, 200)).toEqual({ w: 300, h: 200 })
})
