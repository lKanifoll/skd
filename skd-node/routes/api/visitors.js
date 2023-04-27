const express = require('express')
const intel = require('intel')
const validator = require('validator')
const VisitorModel = require('../../nosql/visitor')
const ImageModel = require('../../nosql/image')
const RequestError = require('../../util/request-error')
const EventSender = require('../../util/event-sender')
const router = express.Router()

const sendAuditEvent = (reason, visitor, user) => {
  EventSender.sendEvent({
    reason: reason,
    object_type: VisitorModel.TYPE,
    object_id: visitor.uuid,
    object_name: visitor.full_name,
    author_id: user.login,

    object_uuid: visitor.uuid,
    author_role: user.role,
    author_login: user.login,
    author_name: user.author_full_name,
    author_link: user.author_link,
    author_image: user.author_image
  })
}

/**
 * Get visitor by pages
 */
router.get('/', (req, res) => {
  const log = intel.getLogger('REST.API.VISITOR.GET')

  VisitorModel.readPage(req.query.page, req.query.page_size, req.query.filter)
    .then(visitor => {
      res.status(200).json(visitor.map(visitor => {
        const data = visitor.json()
        delete data.biometry
        delete data.cards
        data.pin = data.pin ? '********' : ''
        return data
      }))
    })
    .catch(err => {
      log.error(err.message)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

// /**
//  * Get banned visitor
//  */
// router.get('/banned/', (req, res) => {
//   const log = intel.getLogger('REST.API.VISITOR.GET')

//   VisitorModel.readAllBanned()
//     .then(visitor => {
//       res.status(200).json(visitor.map(visitor => {
//         const data = visitor.json()
//         data.pin = data.pin ? '********' : ''
//         return data
//       }))
//     })
//     .catch(err => {
//       log.error(err.message)
//       res.status(err.status || 500).json({ success: false, message: err.message })
//     })
// })

/**
 * Search for visitor
 */
router.get('/search', (req, res) => {
  const log = intel.getLogger('REST.API.VISITOR.SEARCH')

  if (!req.query.surname && !req.query.name && !req.query.filter) {
    log.error(`No search parameters in request query: ${JSON.stringify(req.query)}`)
    res.status(400).json({
      success: false,
      message: 'At least one of search parameters (surname, name or filter) should be in request'
    })
    return
  }

  VisitorModel.search(req.query)
    .then(search => {
      log.debug(`Found ${search.visitor.length} visitors`)
      search.visitor = search.visitor.map(visitor => {
        const data = visitor.json()
        delete data.biometry
        delete data.cards
        return data
      })
      res.status(200).json(search)
    }).catch(err => {
    log.error(`Error searching for visitor: ${err.message}`)
    res.status(500).json({ success: false, message: err.message })
  })
})

/**
 * Search for visitor
 */
router.get('/multisearch', (req, res) => {
  const log = intel.getLogger('REST.API.VISITOR.MULTISEARCH')

  if (!req.query.surname && !req.query.name && !req.query.filter) {
    log.error(`No search parameters in request query: ${JSON.stringify(req.query)}`)
    res.status(400).json({
      success: false,
      message: 'At least one of search parameters (surname, name or filter) should be in request'
    })
    return
  }

  VisitorModel.multiSearch(req.query)
    .then(search => {
      log.debug(`Found ${search.visitor.length} visitors`)
      search.visitors = search.visitor.map(visitor => {
        const data = visitor.json()
        delete data.biometry
        delete data.cards
        return data
      })
      delete search.visitor
      res.status(200).json(search)
    }).catch(err => {
    log.error(`Error searching for visitor: ${err.message}`)
    res.status(500).json({ success: false, message: err.message })
  })
})


/**
 * Get visitor count
 */
router.get('/count', (req, res) => {
  const log = intel.getLogger(`REST.API.VISITOR.GET.COUNT`)
  log.debug('Getting visitor count')

  // For count with status case. We won`t need filter.
  if (req.query.status) {
    VisitorModel.statusCount(req.query.status)
      .then(count => {
         res.status(200).json({ count })
         })
      .catch(err => {
        const message = `Error getting visitor with specified status count: ${err.message}`
        log.error(message)
        res.status(500).json({ success: false, message })
      })
      return
  }

  VisitorModel.count(req.query.filter)
    .then(count => res.status(200).json({ count }))
    .catch(err => {
      const message = `Error getting visitor count: ${err.message}`
      log.error(message)
      res.status(500).json({ success: false, message })
    })
})

/**
 * Get sorted by surname visitor by pages
 */
 router.get('/sort', (req, res) => {
  const log = intel.getLogger('REST.API.VISITOR.GET.SORT')

  VisitorModel.readSortedPage(req.query.page, req.query.page_size, req.query.direction, req.query.column_name)
    .then(visitors => {
      res.status(200).json(visitors.map(visitor => {
        const data = visitor.json()
        delete data.biometry
        delete data.cards
        return data
      }))
    })
    .catch(err => {
      log.error(err.message)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})

/**
 * Get visitor by UUID
 */
router.get('/:uuid', (req, res) => {
  const log = intel.getLogger(`REST.API.VISITOR.GET.${req.params.uuid}`)
  log.debug(`Searching for visitor ${req.params.uuid}`)

  // Validate uuid
  if (!validator.isUUID(req.params.uuid)) {
    log.error(`"${req.params.uuid}" is not valid UUID!`)
    res.status(400).json({ success: false, message: 'Invalid UUID' })
    return
  }

  VisitorModel.findById(req.params.uuid)
    .then(visitor => {
      if (visitor) {
        const data = visitor.json()
        delete data.cards
        delete data.biometry
        res.status(200).json(data)
      } else {
        throw new RequestError(404, `Visitor with UUID ${req.params.uuid} was not found`)
      }
    }).catch(err => {
    log.error(`Error getting visitor: ${err.message}`)
    res.status(500)
    if (err.status) {
      res.status(err.status)
    }
    res.json({ success: false, message: err.message })
  })
})

/**
 * Add new visitor to visitors
 */
router.post('/', (req, res) => {
  const log = intel.getLogger('REST.API.VISITOR.POST')
  req.body.uuid = req.body.uuid.toLowerCase()
  req.body.access_profile = req.body.access_profile.toLowerCase()

  const visitor = new VisitorModel(req.body)

  log.info(`Adding visitor: ${JSON.stringify(visitor.json())}`)

  if (!validator.isUUID(visitor.uuid)) {
    const message = `"${visitor.uuid}" is not valid UUID!`
    log.error(`Error adding new visitor to visitor: ${message}`)
    res.status(400).json({ success: false, message: message })
    return
  }

  visitor.create().then(() => {
    log.info(`Successfully added new visitor ${visitor.uuid} to visitor`)
    sendAuditEvent(EventSender.EVENT_TYPE_CREATE, visitor, req.user)
    res.status(201).json({ success: true })
  }).catch(err => {
    if (!err.status) {
      err.status = 500
    }
    log.error(`Error adding new visitor to visitor: ${err.message}`)
    res.status(err.status).json({ success: false, message: err.message })
  })
})


/**
 * Put banned status visitor
 */
router.put('/ban/:uuid', (req, res) => {
  const log = intel.getLogger(`REST.API.VISITOR.PUT.${req.params.uuid}`)

  let visitor = undefined
  VisitorModel.findById(req.params.uuid)
    .then(found => {
      visitor = found
      if (visitor) {
        visitor.banned = true
        visitor.status = 'BANNED'
        return visitor.update(visitor.json())
      } else {
        throw new RequestError(404, `Visitor does not exists`)
      }
    })
    .then(() => {
      if (visitor.token_modified) {
        sendAuditEvent(EventSender.EVENT_TYPE_MODIFY_TOKEN, visitor, req.user)
      }
      if (visitor.data_modified) {
        sendAuditEvent(EventSender.EVENT_TYPE_MODIFY_DATA, visitor, req.user)
      }

      res.status(200).json({ success: true })
    })
    .catch(err => {
      log.error(`Error editing visitor: ${err.message}`)
      res.status(err.status ? err.status : 500).json({ success: false, message: err.message })
    })
})


/**
 * Put unban visitor
 */
router.put('/unban/:uuid', (req, res) => {
  const log = intel.getLogger(`REST.API.VISITOR.PUT.${req.params.uuid}`)

  let visitor = undefined
  VisitorModel.findById(req.params.uuid)
    .then(found => {
      visitor = found
      if (visitor) {
        visitor.banned = false
        visitor.status = ''
        return visitor.update(visitor.json())
      } else {
        throw new RequestError(404, `Visitor does not exists`)
      }
    })
    .then(() => {
      if (visitor.token_modified) {
        sendAuditEvent(EventSender.EVENT_TYPE_MODIFY_TOKEN, visitor, req.user)
      }
      if (visitor.data_modified) {
        sendAuditEvent(EventSender.EVENT_TYPE_MODIFY_DATA, visitor, req.user)
      }

      res.status(200).json({ success: true })
    })
    .catch(err => {
      log.error(`Error editing visitor: ${err.message}`)
      res.status(err.status ? err.status : 500).json({ success: false, message: err.message })
    })
})

/**
 * Edit visitor
 */
router.put('/:uuid', (req, res) => {
  const log = intel.getLogger(`REST.API.VISITOR.PUT.${req.params.uuid}`)
  if (req.params.uuid !== req.body.uuid) {
    log.error(`UUID path and body parameters mismatch!, path: ${req.params.uuid}, body: ${req.body.uuid}`)
    res.status(400).json({ success: false, message: 'Неверный запрос' })
    return
  }

  req.body.access_profile = req.body.access_profile.toLowerCase()

  let visitor = undefined
  VisitorModel.findById(req.params.uuid)
    .then(found => {
      visitor = found
      if (visitor) {
        return visitor.update(req.body)
      } else {
        throw new RequestError(404, `Visitor does not exists`)
      }
    })
    .then(() => {
      if (visitor.token_modified) {
        sendAuditEvent(EventSender.EVENT_TYPE_MODIFY_TOKEN, visitor, req.user)
      }
      if (visitor.data_modified) {
        sendAuditEvent(EventSender.EVENT_TYPE_MODIFY_DATA, visitor, req.user)
      }

      res.status(200).json({ success: true })
    })
    .catch(err => {
      log.error(`Error editing visitor: ${err.message}`)
      res.status(err.status ? err.status : 500).json({ success: false, message: err.message })
    })
})

/**
 * Delete visitor
 */
router.delete('/:uuid', (req, res) => {
  const log = intel.getLogger(`REST.API.VISITOR.DELETE.${req.params.uuid}`)

  log.debug(`Deleting visitor ${req.params.uuid}`)
  const uuid = req.params.uuid.toLowerCase()
  if (!validator.isUUID(uuid)) {
    log.error(`Error deleting visitor: "${req.params.uuid}" is not valid UUID!`)
    res.status(400).send({ success: false, message: `"${req.params.uuid}" is not valid UUID` })
    return
  }

  let visitor = null
  VisitorModel.findById(uuid)
    .then(found => {
      if (!found) {
        throw new RequestError(404, `Visitor ${req.params.uuid} does not exists`)
      }
      visitor = found

      // eslint-disable-next-line promise/no-nesting
      return ImageModel.deleteById(uuid).catch(err => {
        if (err.status !== 404) {
          throw err
        }
      })
    })
    .then(() => visitor.delete())
    .then(() => {
      log.info(`Successfully deleted visitor ${req.params.uuid}`)

      // Send audit event
      // TODO EventSender.sendEvent - после тестирования сделать рефактор по входящим данным пользовател
      EventSender.sendEvent({
        reason: EventSender.EVENT_TYPE_DELETE,
        object_type: VisitorModel.TYPE,
        object_id: visitor.uuid,
        object_name: visitor.full_name,
        author_id: req.user.login,

        object_uuid: visitor.uuid,
        author_role: req.user?.role || '',
        author_login: req.user?.login || '',
        author_name: req.user?.author_full_name || '',
        author_link: req.user?.author_link || '',
        author_image: req.user?.author_image || ''
      })
      res.status(200).json({ success: true, message: 'OK' })
    }).catch(err => {
    log.error(`Error deleting visitor ${req.params.uuid}: ${err.message}`)
    res.status(500 || err.status).json({ success: false, message: err.message })
  })
})

module.exports = router
