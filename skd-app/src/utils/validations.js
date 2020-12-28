class Validations {
  static notEmpty(value) {
    return Boolean(value)
  }

  static notOnlySpacesNotEmpty(value) {
    return this.notEmpty(value) && !this.onlySpaces_(value)
  }

  static notOnlySpaces(value) {
    return !this.onlySpaces_(value)
  }

  static carNumber(value) {
    // если нет значения в поле, то все ОК, выходим
    if (!value) return true

    return /^[0-9A-Za-zАВЕКМНОРСТУХавекмнорстух]{6,9}$/i.test(value)
  }

  static carNumberDash(value) {
    // если нет значения в поле, то все ОК, выходим
    if (!value) return true

    return /^[0-9A-Za-zАВЕКМНОРСТУХавекмнорстух-]{3,9}$/i.test(value)
  }

  static latinChar(value) {
    return /^[A-Za-z ]+$/i.test(value)
  }

  static latinCharSpecDigit(value) {
    return /^[A-Za-z0-9 !"'№;%:?()_@#$%^&-=+./\\,*]+$/i.test(value)
  }

  static latinCharDash(value) {
    return /^[A-Za-z- ]+$/i.test(value)
  }

  static cyrillicChar(value) {
    return /^[а-яА-ЯёЁ ]+$/i.test(value)
  }

  static phone(value) {
    // если нет значения в поле, то все ОК, выходим
    if (!value) return true

    if (value.length >= 2 && value.length <= 18) {
      const re = /^(?:[-+ #()]?\d+[-+ #()]?){1,}$/g
      return re.test(value)
    } return false
  }

  static email(value) {
    if (value && value.length > 255) return false

    const re = /^[A-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-z0-9](?:[A-z0-9-]{0,61}[A-z0-9])?(?:\.[A-z0-9](?:[A-z0-9-]{0,61}[A-z0-9])?)+$/ig

    return re.test(value)
  }

  static numbers(value) {
    return !/[^0-9]/.test(value)
  }

  static ip(value) {
    // если нет значения в поле, то все ОК, выходим
    if (!value) return true

    const re = /^(([0-9]|[1-9][0-9]|1[0-9]{2}|2[0-4][0-9]|25[0-5])\.){3}([0-9]|[1-9][0-9]|1[0-9]{2}|2[0-4][0-9]|25[0-5])$/

    return re.test(value)
  }

  static onlySpaces_(value) {
    return /^\s+$/g.test(value)
  }
}

export default Validations
