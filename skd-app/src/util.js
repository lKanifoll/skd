'use strict'

class Util {
  /**
   * Request extractor for mithril request method
   * @type {function} - requrest extractor that adds request status code to error
   */
  static get extractor() {
    return function(xhr) {
      if (!xhr.responseText) { return { message: 'Ошибка сети' } }

      const res = JSON.parse(xhr.responseText)
      if (xhr.status < 200 || xhr.status >= 300) {
        if (xhr.status === 403) { res.message = 'Недостаточно прав доступа' }
        const err = new Error(res.message)
        err.status = xhr.status
        throw err
      }

      if (res === undefined) {
        throw new Error(`Ошибка сети`)
      }

      return res
    }
  }
}

export default Util
