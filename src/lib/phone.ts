const brazilianAreaCodes = new Set([
  '11',
  '12',
  '13',
  '14',
  '15',
  '16',
  '17',
  '18',
  '19',
  '21',
  '22',
  '24',
  '27',
  '28',
  '31',
  '32',
  '33',
  '34',
  '35',
  '37',
  '38',
  '41',
  '42',
  '43',
  '44',
  '45',
  '46',
  '47',
  '48',
  '49',
  '51',
  '53',
  '54',
  '55',
  '61',
  '62',
  '63',
  '64',
  '65',
  '66',
  '67',
  '68',
  '69',
  '71',
  '73',
  '74',
  '75',
  '77',
  '79',
  '81',
  '82',
  '83',
  '84',
  '85',
  '86',
  '87',
  '88',
  '89',
  '91',
  '92',
  '93',
  '94',
  '95',
  '96',
  '97',
  '98',
  '99',
])

function getNationalDigits(value: string) {
  const trimmed = value.trim()
  if (!trimmed || !/^\+?[\d\s().-]+$/.test(trimmed)) return null

  const digits = trimmed.replace(/\D/g, '')
  if (
    (digits.length === 12 || digits.length === 13) &&
    digits.startsWith('55')
  ) {
    return digits.slice(2)
  }

  return digits.length === 10 || digits.length === 11 ? digits : null
}

function isValidNationalNumber(digits: string) {
  if (!brazilianAreaCodes.has(digits.slice(0, 2))) return false

  const subscriber = digits.slice(2)
  if (subscriber.length === 8) return /^[2-9]\d{7}$/.test(subscriber)
  if (subscriber.length === 9) return /^9\d{8}$/.test(subscriber)

  return false
}

export function isValidBrazilianPhone(value: string) {
  const nationalDigits = getNationalDigits(value)
  return nationalDigits !== null && isValidNationalNumber(nationalDigits)
}

export function normalizeBrazilianPhone(value: string | null | undefined) {
  const trimmed = value?.trim() ?? ''
  if (!trimmed) return null

  const nationalDigits = getNationalDigits(trimmed)
  if (!nationalDigits || !isValidNationalNumber(nationalDigits)) {
    throw new Error('Informe um telefone brasileiro válido.')
  }

  return `55${nationalDigits}`
}
