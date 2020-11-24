function NOT_EMPTY(value) {
  return Boolean(value)
}

function RUSSIAN_CAR_NUMBER(value) {
  return /^[0-9A-Za-zАВЕКМНОРСТУХавекмнорстух]{6,9}$/i.test(value)
}

const VALIDATIONS = {
  NOT_EMPTY,

  RUSSIAN_CAR_NUMBER,
}

export default VALIDATIONS