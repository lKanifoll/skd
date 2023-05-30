/**
 * Api utils module
 * @module routes/api/api-util
 * @see EventSender
 * @see RequestError
 */

const intel = require('intel')
const validator = require('validator')
const RequestError = require('../../util/request-error')
const EventSender = require('../../util/event-sender')

function sendAuditEvent(reason, object, author) {
  EventSender.sendEvent({
    reason: reason,
    object_type: object.type,
    object_id: object.id,
    object_name: author.author_full_name || object.plan.name,
    author_id: author.login,

    object_uuid: object.id,
    author_role: author.role,
    author_login: author.login,
    author_name: author.author_full_name,
    author_link: author.author_link,
    author_image: author.author_image
  })
}

/**
 * @class ApiUtil represents API utilities namespace
 * @alias ApiUtil
 */
class ApiUtil {

  /**
   * UUID validate format
   * @param {string} uuid
   * @returns {string|null}
   */
  static validateUuid(uuid) {
    if (!uuid) { return null }

    uuid = uuid.toLowerCase()
    if (!validator.isUUID(uuid)) { return null }
    return uuid
  }

  /**
   * Create UUID validator middleware
   * @param  {function}  DataModel         - model class
   * @param  {Boolean} [checkBody=false]   - validate and check body id parameter to be equeal route id parameter
   * @return {function}                    router middleware function
   */
  static uuidValidator(DataModel, checkBody = false) {
    return (req, res, next) => {
      const log = intel.getLogger('REST.API.' + DataModel.LOGGER_NAME)

      const id = ApiUtil.validateUuid(req.params.id)
      if (!id) {
        log.error(`Bad id for ${DataModel.MODEL_DESCRIPTION}: "${req.params.id}"`)
        res.status(400).json({ success: false, message: `Bad id parameter (${req.params.id})` })
        return
      }

      if (checkBody) {
        const bodyId = ApiUtil.validateUuid(req.body.uuid)
        if (bodyId !== id) {
          log.error(`Body and parameters id mismatch for ${DataModel.MODEL_DESCRIPTION}: ${req.params.id} != ${req.body.uuid}`)
          res.status(400).json({ success: false, message: `Body and parameters id mismatch: ${req.params.id} != ${req.body.uuid}`})
          return
        }

        req.body.uuid = bodyId
      }

      req.params.id = id
      next()
    }
  }

  /**
   * Create GET middleware to get all models
   * @param  {function}  model         - model class
   * @return {function}                    router middleware function
   */
  static defaultModelsGet(model) {
    return (req, res) => {
      const DataModel = model || req.Model
      const log = intel.getLogger('REST.API.' + DataModel.LOGGER_NAME + '.GET')

      DataModel.readAll()
        .then(models => res.status(200).json(models.map(model => model.json())))
        .catch(err => {
          log.error(`Error getting ${DataModel.MODEL_DESCRIPTION}: ${err.message}`)
          res.status(err.status || 500).json({ success: false, message: err.message })
        })
    }
  }

  /**
   * Create GET middleware to get model by id
   * @param  {function} DataModel         - model class
   * @param  {string} foreignNamespace    - namespace
   * @return {function}                   - router middleware function
   */
  static getModelsByForeignKey(DataModel, foreignNamespace) {
    return (req, res) => {
      const params = JSON.stringify(req.params).split('"').join('').split('=').join(':')
      const log = intel.getLogger('REST.API.' + DataModel.LOGGER_NAME + '.GET.' + params)

      DataModel.findByForeignKeys(foreignNamespace, req.params)
        .then(models => {
          if (!models || !models.length) { res.status(200).json([]) }
          else { res.status(200).json(models.map(model => model.json())) }
        })
        .catch(err => {
          log.error(`Error getting ${DataModel.MODEL_DESCRIPTION} ${params}: ${err.message}`)
          res.status(err.status || 500).json({ success: false, message: err.message })
        })
    }
  }

  /**
   * Create GET middleware to get model by id
   * @param  {function}  DataModel         - model class
   * @return {function}                    router middleware function
   */
  static defaultModelGet(model) {
    return (req, res) => {
      const DataModel = model || req.Model
      const id = req.params.id
      const log = intel.getLogger('REST.API.' + DataModel.LOGGER_NAME + '.GET.' + id)

      DataModel.findById(id)
        .then(model => {
          if (!model) { throw new RequestError(404, `${DataModel.MODEL_DESCRIPTION} ${id} does not exist`) }
          res.status(200).json(model.json())
        })
        .catch(err => {
          log.error(`Error getting ${DataModel.MODEL_DESCRIPTION} ${id}: ${err.message}`)
          res.status(err.status || 500).json({ success: false, message: err.message })
        })
    }
  }

  /**
   * Create POST middleware to create new model
   * @param  {function}  DataModel         - model class
   * @param  {Boolean} [sendAudit=true]    - send Audit event on success
   * @return {function}                    router middleware function
   */
  static defaultModelPost(DataModel, sendAudit = true) {
    return (req, res) => {
      const log = intel.getLogger('REST.API.' + DataModel.LOGGER_NAME + '.POST')

      if ('uuid' in req.body) {
        const uuid = ApiUtil.validateUuid(req.body.uuid)
        if (!uuid) {
          res.status(400).json({ success: false, message: `${req.body.uuid} is invalid UUID` })
          return
        }
        req.body.uuid = uuid
      }

      const model = new DataModel(req.body)
      model.create()
        .then(() => {
          log.info(`Successfully added new ${DataModel.MODEL_DESCRIPTION} ${model.id}`)
          res.status(201).json({ success: true, message: 'OK' })
          if (sendAudit) { sendAuditEvent(EventSender.EVENT_TYPE_CREATE, { type: DataModel.TYPE, id: model.id, name: model[DataModel.AUDIT_NAME_PROP], plan: model }, req.user) }
        })
        .catch(err => {
          log.error(`Error creating new ${DataModel.MODEL_DESCRIPTION} ${model.id}: ${err.message}`)
          res.status(err.status || 500).json({ success: false, message: err.message })
        })
    }
  }

  /**
   * Create PUT middleware to update existing model data
   * @param  {function}  DataModel         - model class
   * @param  {Boolean} [sendAudit=true]    - send Audit event on success
   * @return {function}                    router middleware function
   */
  static defaultModelPut(DataModel, sendAudit = true) {
    return (req, res) => {
      const log = intel.getLogger('REST.API.' + DataModel.LOGGER_NAME + '.POST')

      let model = null
      DataModel.findById(req.params.id)
        .then(found => {
          if (!found) { throw new RequestError(404, `${DataModel.MODEL_DESCRIPTION} ${req.params.id} does not exist`) }
          model = found
          return model.update(req.body)
        })
        .then(() => {
          res.status(200).json({ success: true, message: 'OK' })
          if (sendAudit) { sendAuditEvent(EventSender.EVENT_TYPE_MODIFY_DATA, { type: DataModel.TYPE, id: model.id, name: model[DataModel.AUDIT_NAME_PROP], plan: model }, req.user) }
        })
        .catch(err => {
          log.error(`Error updating ${DataModel.MODEL_DESCRIPTION} ${req.params.id}: ${err.message}`)
          res.status(err.status || 500).json({ success: false, message: err.message })
        })
    }
  }

  /**
   * Create DELETE middleware to delete existing model
   * @param  {function}  DataModel         - model class
   * @param  {Boolean} [sendAudit=true]    - send Audit event on success
   * @return {function}                    router middleware function
   */
  static defaultModelDelete(DataModel, sendAudit = true) {
    return (req, res) => {
      const log = intel.getLogger('REST.API.' + DataModel.LOGGER_NAME + '.GET')

      const id = req.params.id
      let model = null
      DataModel.findById(id)
        .then(found => {
          if (!found) { throw new RequestError(404, `${DataModel.MODEL_DESCRIPTION} ${id} does not exist`) }
          model = found
          return model.delete()
        })
        .then(() => {
          res.status(200).json({ success: true, message: 'OK' })
          if (sendAudit) { sendAuditEvent(EventSender.EVENT_TYPE_DELETE, { type: DataModel.TYPE, id: model.id, name: model[DataModel.AUDIT_NAME_PROP], plan: model }, req.user) }
        })
        .catch(err => {
          log.error(`Error deleting ${DataModel.MODEL_DESCRIPTION}: ${err.message}`)
          res.status(err.status || 500).json()
        })
    }
  }
}

module.exports = ApiUtil
