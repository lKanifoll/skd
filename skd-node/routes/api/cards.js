const express = require('express')
const intel = require('intel')
const path = require('path')
const CardModel = require(path.join(__dirname, '../../nosql/card'))
const StaffModel = require(path.join(__dirname, '../../nosql/staff'))
const RequestError = require(path.join(__dirname, '../../util/request-error'))
const EventSender = require(path.join(__dirname, '../../util/event-sender'))

const router = express.Router()

const sendAuditEvent = (reason, card, user) => {
  let name = `карта #${card.code}`
  if (card.comment) { name = `${name} "${card.comment}"` }
  EventSender.sendEvent({
    reason: reason,
    object_type: CardModel.TYPE,
    object_id: card.code,
    object_name: name,
    author_id: user.login,
    author_name: user.login
  })
}

/**
 * Get all cards
 */
router.get('/', (_req, res) => {
  const log = intel.getLogger('REST.API.CARD.GET')

  CardModel.readAll().then(cards => {
      log.debug(`Sending ${cards.length} cards`)
      cards.sort((a, b) => {
        return a.code - b.code
      })
      res.status(200).json(cards.map(card => { return card.json() } ))
    }).catch(err => {
      log.error(err.message)
      res.status(500).json({ success: false, message: err.message })
    })
})

/**
 * Get card by code
 */
router.get('/:code', (req, res) => {
  const log = intel.getLogger(`REST.API.CARD.GET.${req.params.code}`)
  log.debug(`Getting card ${req.params.code}`)

  CardModel.findById(req.params.code)
    .then(card => {
      if (card) {
        res.status(200).json(card.json())
      } else {
        return Promise.reject(new RequestError(404, `Card ${req.params.code} does not exist`))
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
  const log = intel.getLogger('REST.API.CARD.POST')
  log.debug(`Posting new card: ${JSON.stringify(req.body)}`)

  const card = new CardModel(req.body)
    card.create()
    .then(affectedUser => {
      log.info(`Successfully added new card ${card.code}`)
      sendAuditEvent(EventSender.EVENT_TYPE_CREATE, card, req.user)
      if (affectedUser) {
        log.info(`Card creation affected user ${res.affectedUser.uuid}`)
        EventSender.sendEvent({
          type: EventSender.EVENT_TYPE_MODIFY_TOKEN,
          object_type: StaffModel.TYPE,
          object_id: affectedUser.uuid,
          object_name: affectedUser.full_name,
          author_id: req.user.login,
          author_name: req.user.login
        })
      }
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
  const log = intel.getLogger(`REST.API.CARD.PUT.${req.params.code}`)
  log.debug(`Updating card ${req.params.code} with: ${JSON.stringify(req.body)}`)

  if (parseInt(req.params.code) !== req.body.code) {
    const message = `Card code from params ${req.params.code} does not match code from db ${req.body.code}`
    log.error(message)
    res.status(400).send({ success: false, message: message })
    return
  }

  CardModel.findById(req.params.code)
    .then(card => {
      if (card) {
        if (card.user_uuid !== req.body.user_uuid) {
          return Promise.reject(new RequestError(400, `Field user_uuid can't be modified from cards api`))
        }
        return card.update(req.body).then(() => card)
      } else {
        return Promise.reject(new RequestError(404, `Card ${req.params.code} does not exist`))
      }
    })
    .then(card => {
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
  const log = intel.getLogger(`REST.API.CARD.DELETE.${req.params.code}`)
  log.debug(`Deleting card ${req.params.code}`)

  CardModel.deleteById(req.params.code)
    .then(res => {
      if (res.affected_user) {
        log.info(`Card deletion affected user ${res.affected_user.uuid}`)
        EventSender.sendEvent({
          type: EventSender.EVENT_TYPE_MODIFY_TOKEN,
          object_type: StaffModel.TYPE,
          object_id: res.affected_user.uuid,
          object_name: res.affected_user.full_name,
          author_id: req.user.login,
          author_name: req.user.login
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
