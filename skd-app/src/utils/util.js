import Localized from '../models/localiztion'

const localized_ = new Localized()

class Util {
  /**
   * Request extractor for mithril request method
   * @type {function} - requrest extractor that adds request status code to error
   */
  static get extractor() {
    return xhr => {
      if (!xhr.responseText) { return { message: localized_.firmwareNetError } }

      const res = JSON.parse(xhr.responseText)
      if (xhr.status < 200 || xhr.status >= 300) {
        if (xhr.status === 403) { res.message = localized_.firmwareNotRights }
        const err = new Error(res.message)
        err.status = xhr.status
        throw err
      }

      if (res === undefined) {
        throw new Error(localized_.firmwareNetError)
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

  /** Кастомное нимирование.
   * @param {function} timing   - Функция расчёта времени, как CSS-свойство transition-timing-function,
   *                              которая будет вычислять прогресс анимации (как ось y у кривой Безье) в
   *                              зависимости от прошедшего времени (0 в начале, 1 в конце).
   * @param {function} draw     - Функция отрисовки, которая получает аргументом значение прогресса анимации
   *                              и отрисовывает его. Значение progress=0 означает, что анимация находится в начале,
   *                              и значение progress=1 – в конце.
   * @param {function} duration - Продолжительность анимации в мс. Например, 1000.
   * */
  static animate({ timing, draw, duration }) {
    const start = performance.now()

    requestAnimationFrame(function animate(time) {
      // timeFraction изменяется от 0 до 1
      let timeFraction = (time - start) / duration
      if (timeFraction > 1) timeFraction = 1

      // вычисление текущего состояния анимации
      const progress = timing(timeFraction)

      draw(progress) // отрисовать её

      if (timeFraction < 1) {
        requestAnimationFrame(animate)
      }
    })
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
