const router = require('express').Router()
const path = require('path')
const AccessProfileModel = require(path.join(__dirname, '../../nosql/access-profile'))
const ApiUtil = require(path.join(__dirname, './api-util'))

router.get('/', ApiUtil.defaultModelsGet(AccessProfileModel))
router.get('/:id', ApiUtil.uuidValidator(AccessProfileModel), ApiUtil.defaultModelGet(AccessProfileModel))
router.post('/', ApiUtil.defaultModelPost(AccessProfileModel))
router.put('/:id', ApiUtil.uuidValidator(AccessProfileModel, true), ApiUtil.defaultModelPut(AccessProfileModel))
router.delete('/:id', ApiUtil.uuidValidator(AccessProfileModel), ApiUtil.defaultModelDelete(AccessProfileModel))

module.exports = router
