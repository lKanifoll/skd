/**
 * Get biometry device convolution job module
 * @module util/jobs/get-convolution-job
 * @see GetConvolutionJob
 * @see BasicJobImpl
 * @see RemoteJobsCtl
 */

const path = require('path')
const { v1: genUuid } = require('uuid')
const BasicJobImpl = require(path.join(__dirname, './basic-job-impl'))
const configurator = require(path.join(__dirname, '../configurator'))
const StaffBioModel = require(path.join(__dirname, '../../nosql/staff-bio'))

/**
 * @class GetConvolutionJob implements get biometry device convolution job
 * @alias GetConvolutionJob
 */
class GetConvolutionJob extends BasicJobImpl {

  /**
   * @typedef GetConvolutionJob.Options
   * @type {object}
   * @property {string} user_uuid      - user id
   * @property {string} biometry_uuid  - biometry device id
   * @property {string} biometry_model - biometry device model
   * @property {string} [card_code]    - card code to set as biometry card
   */

  /** @type {string} */
  static get TYPE() { return 'GET_CONVOLUTION' }

  /** @type {string} */
  static get NAME() { return 'Получения биометрической свёртки пользователя' }

  /**
   * Create new instance of GetConvolutionJob
   * @param {string} id                         - job id
   * @param {GetConvolutionJob.Options} options - job parameters
   */
  constructor(id, options) {
    super(id, options)
    this.handlerId_ = ''
  }

  /**
   * Start job execution
   */
  start() {
    super.start()

    this.handlerId_ = genUuid()
    const timer = setTimeout(() => {
      this.fail('Истекло время ожидания считывателя')
    }, 60000)

    const handler = reply => {
      switch(reply.biometryState) {
        case 'allow':
          this.progress_ = 50
          this.emit('progressChanged', this.progress_, this)
          this.progress_ = 51
          return
        case 'gotConvolution':
          configurator.removeHandler(this.handlerId_)
          this.handlerId_ = ''
          clearTimeout(timer)
          this.recordConvolution(reply)
          return
        case 'ERROR':
          this.fail('Ошибка биометрического устройства')
          return
        default:
          this.log_.warn(`Unexpected biometry state ${reply.biometryState}`)
      }
    }

    configurator.addHandler(this.handlerId_, handler)

    configurator.sendRequest({
      type: 'GET BIOMETRY CONVOLUTION',
      biometry_uuid: this.options_.biometry_uuid,
      user_uuid: this.options_.user_uuid,
      req_id: this.handlerId_
    })
  }


  /**
   * Handle biometry device gotConvolution message
   * @param {object} reply - biometry device reply
   */
  async recordConvolution(reply) {
    try {
      this.log_.debug(`Recording biometry convolution for ${reply.user_uuid} from ${this.options_.biometry_model}`)

      let model = await StaffBioModel.findById(reply.user_uuid)
      if (model) {
        const data = { ...model.json() }
        await model.readRevision()
        data[this.options_.biometry_model] = reply.data
        if (this.options_.card_code) { data.card_code = this.options_.card_code }
        await model.update(data)
      } else {
        const data = { uuid: reply.user_uuid }
        data[this.options_.biometry_model] = reply.data
        if (this.options_.card_code) { data.card_code = this.options_.card_code }
        model = new StaffBioModel(data)
        await model.create()
      }

      this.complete()
    } catch (err) {
      this.log_.error(`Error recording biometry convolution: ${err.message}`)
      this.fail(`Ошибка при сохранении свёртки: ${err.message}`)
    }
  }

  /**
   * Finalize job execution
   */
  finalize() {
    configurator.removeHandler(this.handlerId_)
    this.handlerId_ = ''
    super.finalize()
  }
}

module.exports = GetConvolutionJob