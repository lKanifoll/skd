const express = require('express')
const intel = require('intel')
const IdentifierModel = require('../../nosql/identifier')
const StaffModel = require('../../nosql/staff')
const StaffBioModel = require('../../nosql/staff-bio')
const RequestError = require('../../util/request-error')
const EventSender = require('../../util/event-sender')

const router = express.Router()

const sendAuditEvent = (reason, identifier, user) => {
  let name = `идентификатор #${identifier.code}`
  if (identifier.comment) { name = `${name} "${identifier.comment}"` }
  EventSender.sendEvent({
    reason: reason,
    object_type: IdentifierModel.TYPE,
    object_id: identifier.code,
    object_name: name,
    author_id: user.login,

    object_uuid: identifier.code,
    author_role: user.role,
    author_login: user.login,
    author_name: user.author_full_name,
    author_link: user.author_link,
    author_image: user.author_image,
  })
}

/**
 * Get all identifiers
 */
router.get('/', (req, res) => {
  const log = intel.getLogger('REST.API.IDENTIFIER.GET')

  log.verbose(`Getting identifiers page ${req.query.page} of size ${req.query.page_size}`)

  IdentifierModel.readPage(req.query.page, req.query.page_size)
    .then(identifiers => {
      log.debug(`Sending ${identifiers.length} identifiers`)
      res.status(200).json(identifiers.map(identifier => identifier.json()))
    }).catch(err => {
      log.error(err.message)
      res.status(500).json({ success: false, message: err.message })
    })
})

/**
 * Identifiers search
 */
router.get('/search', (req, res) => {
  const log = intel.getLogger('REST.API.IDENTIFIER.SEARCH.GET')

  log.verbose(`Searching for identifiers by "${req.query.search_query}", page size: ${req.query.page_size}, cursor: ${req.query.cursor}`)

  IdentifierModel.search(req.query.search_query, req.query.page_size, req.query.cursor)
    .then(result => {
      log.verbose(`Found ${result.identifiers.length} identifiers`)
      result.identifiers = result.identifiers.map(identifier => identifier.json())
      res.status(200).json(result)
    })
    .catch(err => {
      log.error(`Error searching for identifiers (query: ${JSON.stringify(req.query)}): ${err.message}`)
      res.status(500).json({ success: false, message: err.message })
    })
})

/**
 * Get sorted by column name pages
 */
router.get('/sort', (req, res) => {
  const log = intel.getLogger('REST.API.IDENTIFIER.GET.SORT')

  IdentifierModel.readSortedPage(req.query.page, req.query.page_size, req.query.direction, req.query.column_name)
    .then(identifiers => {
      res.status(200).json(identifiers.map(identifier => identifier.json()))
    })
    .catch(err => {
      log.error(err.message)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

/**
 * Get identifiers overall count
 */
router.get('/count', (_req, res) => {
  const log = intel.getLogger('REST.API.IDENTIFIER.GET.COUNT')

  IdentifierModel.count()
    .then(count => {
      res.status(200).json({ count })
    }).catch(err => {
      log.error(`Error counting identifiers: ${err.message}`)
      res.status(500).json({ success: false, message: err.message })
    })
})

router.get('/generate', (req, res) => {
  const log = intel.getLogger('REST.API.IDENTIFIER.GET.COUNT')

  IdentifierModel.generateCode(req.query.format).then(code => {
    res.status(200).json({code })
  }).catch(err => {
    log.error(`Error counting identifiers: ${err.message}`)
    res.status(500).json({ success: false, message: err.message })
  })
})

/**
 * Get identifier extended privileges description
 */
router.get('/ext_privileges', (_req, res) => {
  res.status(200).json(IdentifierModel.EXT_PRIVILEGES)
})

/**
 * Get identifier by code
 */
router.get('/:code', (req, res) => {
  const log = intel.getLogger(`REST.API.IDENTIFIER.GET.${req.params.code}`)
  log.debug(`Getting identifier ${req.params.code}`)

  IdentifierModel.findById(req.params.code)
    .then(identifier => {
      if (identifier) {
        res.status(200).json(identifier.json())
      } else {
        throw new RequestError(404, `identifier ${req.params.code} does not exist`)
      }
    })
    .catch(err => {
      if (err.status) {
        res.status(err.status)
      } else {
        res.status(500)
      }
      res.json({ success: false, message: err.message })
    })
})

/**
 * Add new identifier to system
 */
router.post('/', (req, res) => {
  const log = intel.getLogger('REST.API.IDENTIFIER.POST')
  log.debug(`Posting new identifier: ${JSON.stringify(req.body)}`)

  const identifier = new IdentifierModel(req.body)
    identifier.create()
    .then(() => {
      log.info(`Successfully added new identifier ${identifier.code}`)
      sendAuditEvent(EventSender.EVENT_TYPE_CREATE, identifier, req.user)
      res.status(201).json({ success: true })
    })
    .catch(err => {
      res.status(500)
      if (err.status) { res.status(err.status) }
      log.error(`Error posting new identifier, error: ${err.message}`)
      res.json({ success: false, message: err.message })
    })
})

/**
* Update identifier data
*/
router.put('/:code', (req, res) => {
  const log = intel.getLogger(`REST.API.IDENTIFIER.PUT.${req.params.code}`)
  log.debug(`Updating identifier ${req.params.code} with: ${JSON.stringify(req.body)}`)

  if (req.params.code !== req.body.code) {
    const message = `identifier code from params ${req.params.code} does not match code from db ${req.body.code}`
    log.error(message)
    res.status(400).send({ success: false, message: message })
    return
  }

  let identifier = undefined
  IdentifierModel.findById(req.params.code)
    .then(found => {
      identifier = found
      if (identifier) {
        if (identifier.user_uuid !== req.body.user_uuid) {
          throw new RequestError(400, `Field user_uuid can't be modified from identifiers api`)
        }
        return identifier.update(req.body)
      } else {
        throw new RequestError(404, `identifier ${req.params.code} does not exist`)
      }
    })
    .then(() => {
      log.info(`Successfully updated identifier with code ${req.params.code}`)
      if (identifier.privilege_modified) {
        sendAuditEvent(EventSender.EVENT_TYPE_MODIFY_TOKEN, identifier, req.user)
      } else {
        sendAuditEvent(EventSender.EVENT_TYPE_MODIFY_DATA, identifier, req.user)
      }
      res.status(200).json({ success: true })
    })
    .catch(err => {
      log.error(`Error patching identifier ${req.params.code}: ${err.message}`)
      if (err.status) {
        res.status(err.status)
      } else {
        res.status(500)
      }
      res.json({ success: false, message: err.message })
    })
})

/**
 * Delete identifier
 */
router.delete('/:code', async (req, res) => {
  const log = intel.getLogger(`REST.API.IDENTIFIER.DELETE.${req.params.code}`)
  log.debug(`Deleting identifier ${req.params.code}`)

  const identifier = await IdentifierModel.findById(req.params.code)
  if (!identifier) {
    res.status(404).json({ success: false, message: `Идентификатор с кодом ${req.params.code} не существует` })
    return
  }
  const biouser = await StaffBioModel.findById(identifier.user_uuid)
  if (biouser && biouser.json().card_code === req.params.code) {
    res.status(400).json({ success: false, message: 'Карта связана с биометрией' })
    return
  }

  IdentifierModel.deleteById(req.params.code)
    .then(res => {
      if (res.affected_user) {
        log.info(`identifier deletion affected user ${res.affected_user.uuid}`)

        // TODO EventSender.sendEvent - после тестирования сделать рефактор по входящим данным пользовател
        EventSender.sendEvent({
          type: EventSender.EVENT_TYPE_MODIFY_TOKEN,
          object_type: StaffModel.TYPE,
          object_id: res.affected_user.uuid,
          object_name: res.affected_user.full_name,
          author_id: req.user.login,

          object_uuid: res.affected_user.uuid,
          author_role: req.user?.role || '',
          author_login: req.user?.login || '',
          author_name: req.user?.author_full_name || '',
          author_link: req.user?.author_link || '',
          author_image: req.user?.author_image || ''
        })
      }
      return res.identifier
    })
    .then(identifier => {
      log.info(`Successfully deleted identifier ${req.params.code}`)
      sendAuditEvent(EventSender.EVENT_TYPE_DELETE, identifier, req.user)
      res.status(200).json({ success: true })
    })
    .catch(err => {
      log.error(`Error deleting identifier ${req.params.code}: ${err}`)
      if (err.status) {
        res.status(err.status)
      } else {
        res.status(500)
      }
      res.json({ success: false, message: err.message })
    })
})

module.exports = router
