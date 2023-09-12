const router = require('express').Router()
const AccessProfileModel = require('../../nosql/access-profile')
const ApiUtil = require('./api-util')
const intel = require('intel')

function uuidAdapter(req, _res, next) {
  req.body.access_points.forEach(item => {
    item.uuid = item.uuid.toLowerCase()
    item.schedule_uuid = item.schedule_uuid.toLowerCase()
  })

  next()
}

router.get('/', ApiUtil.defaultModelsGet(AccessProfileModel))
router.get('/user', (req, res) => {
  const id = req.query.id
  const userId = req.query.user_id
  const log = intel.getLogger('REST.API.' + AccessProfileModel.LOGGER_NAME + '.GET.' + id)

  AccessProfileModel.readUserAccessProfile(id, userId)
    .then(profile => {
      res.status(200).json(profile)
    })
    .catch(err => {
      log.error(`Error getting ${AccessProfileModel.MODEL_DESCRIPTION} ${id}: ${err.message}`)
      res.status(err.status || 500).json({ success: false, message: err.message })
    })
})
router.get('/:id', ApiUtil.uuidValidator(AccessProfileModel), ApiUtil.defaultModelGet(AccessProfileModel))
router.post('/', uuidAdapter, ApiUtil.defaultModelPost(AccessProfileModel))
router.put('/:id', uuidAdapter, ApiUtil.uuidValidator(AccessProfileModel, true), ApiUtil.defaultModelPut(AccessProfileModel))
router.delete('/:id', ApiUtil.uuidValidator(AccessProfileModel), ApiUtil.defaultModelDelete(AccessProfileModel))

module.exports = router
