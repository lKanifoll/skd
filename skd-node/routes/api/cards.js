const express = require('express')
const redis = require('redis')
const intel = require('intel')
const path = require('path')
const CardModel = require(path.join(__dirname, '../../nosql/card'))
const RequestError = require(path.join(__dirname, '../../util/request-error'))

const router = express.Router()
const db = redis.createClient()

const redisLog = intel.getLogger('SERVER.API.CARD.REDIS')
db.on('error', err => redisLog.error(`${err}`))

/**
 * Get all cards
 */
router.get('/', (_req, res) => {
  const log = intel.getLogger('SERVER.API.CARD.GET')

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
  const log = intel.getLogger(`SERVER.API.CARD.GET.${req.params.code}`)
  log.debug(`Getting card ${req.params.code}`)

  CardModel.findById(req.params.code)
    .then(card => {
      res.status(200).return(card.json())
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
  const log = intel.getLogger('SERVER.API.CARD.POST')
  log.debug(`Posting new card: ${JSON.stringify(req.body)}`)

  const card = new CardModel(req.body)
  CardModel.findById()
    .then(found => {
      if (found) {
        return Promise.reject(new RequestError(409, `Карта с кодом ${req.body.code} уже существует`))
      } else {
        return card.record
      }
    })
    .then(() => {
      log.info(`Successfully added new card ${card.code}`)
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
  const log = intel.getLogger(`SERVER.API.CARD.PUT.${req.params.code}`)
  log.debug(`Updating card ${code}`)

  if (req.parms.code !== req.body.code) {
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

        return card.update(req.body)
      }
    })
    .then(() => {
      log.info(`Successfully updated card with code ${req.params.code}`)
      res.status(200).json({ success: true })
    })
    .catch(err => {
      log.error(`Error patching card ${req.params.code}: ${err.message}`)
      if (err.status) {
        res.status(err.status)
      } else {
        res.status(500)
      }
      res.json({ sucess: false, message: err.message })
    })
})

router.delete('/:code', (req, res) => {
  // const 
})

module.exports = router
