class Util {
  /**
   * Request extractor for mithril request method
   * @type {function} - requrest extractor that adds request status code to error
   */
  static get extractor() {
    return xhr => {
      if (!xhr.responseText) { return { message: 'Ошибка сети' } }

      const res = JSON.parse(xhr.responseText)
      if (xhr.status < 200 || xhr.status >= 300) {
        if (xhr.status === 403) { res.message = 'Недостаточно прав доступа' }
        const err = new Error(res.message)
        err.status = xhr.status
        throw err
      }

      if (res === undefined) {
        throw new Error('Ошибка сети')
      }

      return res
    }
  }

  /** Метод возвражает строку с заглавным первым символом.
   * @param {string} string - строка.
   * */
  static capFirst(string) {
    if (!string) { return string }
    return string.charAt(0).toLocaleUpperCase() + string.slice(1).toLocaleLowerCase()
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

    window.setTimeout(() => {
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)
    }, 0)
  }
}

export default Util
