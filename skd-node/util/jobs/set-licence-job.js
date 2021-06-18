const path = require('path')
const { v1: genUuid } = require('uuid')
const BasicJobImpl = require(path.join(__dirname, './basic-job-impl'))
const configurator = require(path.join(__dirname, '../configurator'))

class SetLicenceJob extends BasicJobImpl {
  static get TYPE() { return 'SET_LICENCE' }
  static get NAME() { return 'Установка файла лицензии' }

  constructor(id, options) {
    super(id, options)
    this.handlerId_ = ''
  }

  start() {
    super.start()

    this.handlerId_ = genUuid()
    const timer = setTimeout(() => {
      configurator.removeHandler(this.handlerId_)
      this.fail('Истекло время ожидания центра лицензий')
    }, 10000)

    const handler = reply => {
      configurator.removeHandler(this.handlerId_)
      this.handlerId_ = ''
      clearTimeout(timer)
      if (reply.type === 'LICENCE UPGRADED') {
        this.complete()
      } else {
        this.fail('Неверный файл лицензии')
      }
    }

    configurator.addHandler(this.handlerId_, handler)
    configurator.upgradeLicence(this.handlerId_, this.options_.licence)

    this.progress_ = 10
  }

  stop() {
    configurator.removeHandler(this.handlerId_)
    this.handlerId_ = ''
    super.stop()
  }
}

module.exports = SetLicenceJob