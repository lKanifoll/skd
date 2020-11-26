function NOT_EMPTY(value) {
  return Boolean(value)
}

function CAR_NUMBER(value) {
  // если нет значения в поле, то все ОК, выходим
  if (!value) return true

  return /^[0-9A-Za-zАВЕКМНОРСТУХавекмнорстух]{6,9}$/i.test(value)
}

function CAR_NUMBER_DASH(value) {
  // если нет значения в поле, то все ОК, выходим
  if (!value) return true

  return /^[0-9A-Za-zАВЕКМНОРСТУХавекмнорстух-]{6,9}$/i.test(value)
}

function LATIN_CHAR(value) {
  return /^[A-Za-z ]+$/i.test(value)
}

function LATIN_CHAR_SPEC_DIGIT(value) {
  return /^[A-Za-z0-9 !"'№;%:?()_@#$%^&-=+./\\,*]+$/i.test(value)
}

function LATIN_CHAR_DASH(value) {
  return /^[A-Za-z- ]+$/i.test(value)
}

function CYRILLIC_CHAR(value) {
  return /^[а-яА-ЯёЁ ]+$/i.test(value)
}

function PHONE(value) {
  // если нет значения в поле, то все ОК, выходим
  if (!value) return true

  if (value.length >= 2 && value.length <= 18) {
    const re = /^(?:[-+ #()]?\d+[-+ #()]?){1,}$/g
    return re.test(value)
  } return false
}

function EMAIL(value) {
  if (value && value.length > 255) return false

  const re = /^[A-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-z0-9](?:[A-z0-9-]{0,61}[A-z0-9])?(?:\.[A-z0-9](?:[A-z0-9-]{0,61}[A-z0-9])?)+$/ig

  return re.test(value)
}

function NUMBERS(value) {
  if (/[^0-9]/.test(value)) return false
  return true
}

function only_spaces(value) {
  return /^\s+$/g.test(value)
}

const VALIDATIONS = {
  NOT_EMPTY,

  NOT_EMPTY_NOT_SPACES: value => NOT_EMPTY(value) && !only_spaces(value),

  NOT_ONLY_SPACES: value => !only_spaces(value),

  CAR_NUMBER,

  CAR_NUMBER_DASH,

  LATIN_CHAR,

  LATIN_CHAR_DASH,

  LATIN_CHAR_SPEC_DIGIT,

  CYRILLIC_CHAR,

  PHONE,

  EMAIL,

  NUMBERS
}

export default VALIDATIONS
