import { afterEach, describe, expect, it } from 'vitest'
import { getPdfPalette } from './pdf-theme'

const tokens = {
  '--foreground': '#293431',
  '--card': '#ffffff',
  '--disabled-foreground': '#53605a',
  '--border': '#e5e8e5',
  '--input-border': '#87938d',
  '--secondary': '#eef3f0',
}

afterEach(() => {
  for (const token of Object.keys(tokens)) {
    document.documentElement.style.removeProperty(token)
  }
})

describe('PDF theme', () => {
  it('reads colors from the app theme tokens', () => {
    for (const [token, value] of Object.entries(tokens)) {
      document.documentElement.style.setProperty(token, value)
    }

    expect(getPdfPalette()).toEqual({
      foreground: '#293431',
      surface: '#ffffff',
      mutedForeground: '#53605a',
      border: '#e5e8e5',
      strongBorder: '#87938d',
      softSurface: '#eef3f0',
    })
  })

  it('reports a missing token instead of silently using a mismatched color', () => {
    expect(() => getPdfPalette()).toThrow('Missing PDF color token')
  })
})
