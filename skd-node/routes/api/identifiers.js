const express = require('express')
const intel = require('intel')
const IdentifierModel = require('../../nosql/identifier')
const StaffModel = require('../../nosql/staff')
const RequestError = require('../../util/request-error')
const EventSender = require('../../util/event-sender')

const router = express.Router()

const sendAuditEvent = (reason, card, user) => {
  let name = `идентификатор #${card.code}`
  if (card.comment) { name = `${name} "${card.comment}"` }
  EventSender.sendEvent({
    reason: reason,
    object_type: IdentifierModel.TYPE,
    object_id: card.code,
    object_name: name,
    author_id: user.login,

    object_uuid: card.code,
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

  log.verbose(`Getting cards page ${req.query.page} of size ${req.query.page_size}`)

  IdentifierModel.readPage(req.query.page, req.query.page_size)
    .then(cards => {
      log.debug(`Sending ${cards.length} cards`)
      res.status(200).json(cards.map(card => card.json()))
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

  log.verbose(`Searching for cards by "${req.query.search_query}", page size: ${req.query.page_size}, cursor: ${req.query.cursor}`)

  IdentifierModel.search(req.query.search_query, req.query.page_size, req.query.cursor)
    .then(result => {
      log.verbose(`Found ${result.cards.length} cards`)
      result.cards = result.cards.map(card => card.json())
      res.status(200).json(result)
    })
    .catch(err => {
      log.error(`Error searching for cards (query: ${JSON.stringify(req.query)}): ${err.message}`)
      res.status(500).json({ success: false, message: err.message })
    })
})

/**
 * Get cards overall count
 */
router.get('/count', (_req, res) => {
  const log = intel.getLogger('REST.API.IDENTIFIER.GET.COUNT')

  IdentifierModel.count()
    .then(count => {
      res.status(200).json({ count })
    }).catch(err => {
      log.error(`Error counting cards: ${err.message}`)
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
 * Get card extended privileges description
 */
router.get('/ext_privileges', (_req, res) => {
  res.status(200).json(IdentifierModel.EXT_PRIVILEGES)
})

/**
 * Get card by code
 */
router.get('/:code', (req, res) => {
  const log = intel.getLogger(`REST.API.IDENTIFIER.GET.${req.params.code}`)
  log.debug(`Getting card ${req.params.code}`)

  IdentifierModel.findById(req.params.code)
    .then(card => {
      if (card) {
        res.status(200).json(card.json())
      } else {
        throw new RequestError(404, `Card ${req.params.code} does not exist`)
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
 * Add new card to system
 */
router.post('/', (req, res) => {
  const log = intel.getLogger('REST.API.IDENTIFIER.POST')
  log.debug(`Posting new card: ${JSON.stringify(req.body)}`)

  const card = new IdentifierModel(req.body)
    card.create()
    .then(() => {
      log.info(`Successfully added new card ${card.code}`)
      sendAuditEvent(EventSender.EVENT_TYPE_CREATE, card, req.user)
      res.status(201).json({ success: true })
    })
    .catch(err => {
      res.status(500)
      if (err.status) { res.status(err.status) }
      log.error(`Error posting new card, error: ${err.message}`)
      res.json({ success: false, message: err.message })
    })
})

/**
* Update card data
*/
router.put('/:code', (req, res) => {
  const log = intel.getLogger(`REST.API.IDENTIFIER.PUT.${req.params.code}`)
  log.debug(`Updating card ${req.params.code} with: ${JSON.stringify(req.body)}`)

  if (req.params.code !== req.body.code) {
    const message = `Card code from params ${req.params.code} does not match code from db ${req.body.code}`
    log.error(message)
    res.status(400).send({ success: false, message: message })
    return
  }

  let card = undefined
  IdentifierModel.findById(req.params.code)
    .then(found => {
      card = found
      if (card) {
        if (card.user_uuid !== req.body.user_uuid) {
          throw new RequestError(400, `Field user_uuid can't be modified from cards api`)
        }
        return card.update(req.body)
      } else {
        throw new RequestError(404, `Card ${req.params.code} does not exist`)
      }
    })
    .then(() => {
      log.info(`Successfully updated card with code ${req.params.code}`)
      if (card.privilege_modified) {
        sendAuditEvent(EventSender.EVENT_TYPE_MODIFY_TOKEN, card, req.user)
      } else {
        sendAuditEvent(EventSender.EVENT_TYPE_MODIFY_DATA, card, req.user)
      }
      res.status(200).json({ success: true })
    })
    .catch(err => {
      log.error(`Error patching card ${req.params.code}: ${err.message}`)
      if (err.status) {
        res.status(err.status)
      } else {
        res.status(500)
      }
      res.json({ success: false, message: err.message })
    })
})

/**
 * Delete card
 */
router.delete('/:code', (req, res) => {
  const log = intel.getLogger(`REST.API.IDENTIFIER.DELETE.${req.params.code}`)
  log.debug(`Deleting card ${req.params.code}`)

  IdentifierModel.deleteById(req.params.code)
    .then(res => {
      if (res.affected_user) {
        log.info(`Card deletion affected user ${res.affected_user.uuid}`)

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
      return res.card
    })
    .then(card => {
      log.info(`Successfully deleted card ${req.params.code}`)
      sendAuditEvent(EventSender.EVENT_TYPE_DELETE, card, req.user)
      res.status(200).json({ success: true })
    })
    .catch(err => {
      log.error(`Error deleting card ${req.params.code}: ${err}`)
      if (err.status) {
        res.status(err.status)
      } else {
        res.status(500)
      }
      res.json({ success: false, message: err.message })
    })
})

module.exports = router
