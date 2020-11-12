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

  /** Метод инициализирует загрузку файла.
   * @param {Blob} file - Blob файл.
   * @param {string} fileName - имя файла вместе с расширением.
   * */
  triggerDownloadFile(file, fileName) {
    const url = window.URL.createObjectURL(file)
    const link = document.createElement('a')

    link.href = url
    link.download = fileName

    document.body.append(link)
    link.click()

    //TODO setImmediate Non-standard
    window.setImmediate(() => {
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)
    })
  }
}

export default Util
