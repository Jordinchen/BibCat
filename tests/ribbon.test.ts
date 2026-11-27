import { describe, expect, it } from 'vitest'
import { oneLine } from '../src/renderer/src/util'

describe('Tooltip aus zweizeiliger Beschriftung', () => {
  it('ersetzt den Umbruch durch ein Leerzeichen', () => {
    expect(oneLine('Neuer\nEintrag')).toBe('Neuer Eintrag')
    expect(oneLine('New\nitem')).toBe('New item')
  })
  it('fügt getrennte Wörter wieder zusammen', () => {
    expect(oneLine('Schnell-\nerfassung')).toBe('Schnellerfassung')
    expect(oneLine('Einstel-\nlungen')).toBe('Einstellungen')
  })
  it('behält echte Bindestriche', () => {
    expect(oneLine('CSV-\nExport')).toBe('CSV-Export')
  })
  it('lässt einzeilige Beschriftungen unverändert', () => {
    expect(oneLine('Sichern')).toBe('Sichern')
  })
})
