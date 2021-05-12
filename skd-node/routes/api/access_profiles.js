const router = require('express').Router()
const path = require('path')
const AccessProfileModel = require(path.join(__dirname, '../../nosql/access-profile'))
const ApiUtil = require(path.join(__dirname, './api-util'))

function uuidAdapter(req, _res, next) {
  req.body.access_points.forEach(item => {
    item.uuid = item.uuid.toLowerCase()
    item.schedule_uuid = item.schedule_uuid.toLowerCase()
  })

  next()
}

router.get('/', ApiUtil.defaultModelsGet(AccessProfileModel))
router.get('/:id', ApiUtil.uuidValidator(AccessProfileModel), ApiUtil.defaultModelGet(AccessProfileModel))
router.post('/', uuidAdapter, ApiUtil.defaultModelPost(AccessProfileModel))
router.put('/:id', uuidAdapter, ApiUtil.uuidValidator(AccessProfileModel, true), ApiUtil.defaultModelPut(AccessProfileModel))
router.delete('/:id', ApiUtil.uuidValidator(AccessProfileModel), ApiUtil.defaultModelDelete(AccessProfileModel))

module.exports = router
