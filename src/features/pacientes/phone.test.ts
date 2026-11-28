import { describe, expect, it } from 'vitest'
import { isValidBrazilianPhone, normalizeBrazilianPhone } from '@/lib/phone'

describe('Brazilian phone normalization', () => {
  it('adds country code 55 to a valid local mobile number', () => {
    expect(normalizeBrazilianPhone('(11) 99999-1234')).toBe('5511999991234')
  })

  it('keeps an existing country code and removes formatting', () => {
    expect(normalizeBrazilianPhone('+55 21 2345-6789')).toBe('552123456789')
  })

  it('accepts an empty optional value and rejects invalid numbers', () => {
    expect(normalizeBrazilianPhone('')).toBeNull()
    expect(isValidBrazilianPhone('1234')).toBe(false)
    expect(isValidBrazilianPhone('(20) 99999-1234')).toBe(false)
    expect(() => normalizeBrazilianPhone('not a phone')).toThrow()
  })
})
