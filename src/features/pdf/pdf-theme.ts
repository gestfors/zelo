export interface PdfPalette {
  foreground: string
  surface: string
  mutedForeground: string
  border: string
  strongBorder: string
  softSurface: string
}

function readColorToken(styles: CSSStyleDeclaration, token: string) {
  const value = styles.getPropertyValue(token).trim()
  if (!value) {
    throw new Error(`Missing PDF color token: ${token}`)
  }
  return value
}

export function getPdfPalette(): PdfPalette {
  const styles = getComputedStyle(document.documentElement)
  return {
    foreground: readColorToken(styles, '--foreground'),
    surface: readColorToken(styles, '--card'),
    mutedForeground: readColorToken(styles, '--disabled-foreground'),
    border: readColorToken(styles, '--border'),
    strongBorder: readColorToken(styles, '--input-border'),
    softSurface: readColorToken(styles, '--secondary'),
  }
}
