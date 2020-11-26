function NOT_EMPTY(value) {
  return Boolean(value)
}

function CAR_NUMBER(value) {
  return /^[0-9A-Za-zАВЕКМНОРСТУХавекмнорстух]{6,9}$/i.test(value)
}

const VALIDATIONS = {
  NOT_EMPTY,

  CAR_NUMBER,
}

export default VALIDATIONS