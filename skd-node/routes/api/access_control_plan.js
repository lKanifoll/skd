const router = require('express').Router()
const path = require('path')
const AccessControlPlanModel = require(path.join(__dirname, '../../nosql/access-control-plan.js'))
const ApiUtil = require(path.join(__dirname, './api-util'))

router.get('/', ApiUtil.defaultModelsGet(AccessControlPlanModel))
router.post('/', ApiUtil.defaultModelPost(AccessControlPlanModel))
router.get('/:id', ApiUtil.uuidValidator(AccessControlPlanModel), ApiUtil.defaultModelGet(AccessControlPlanModel))
router.put('/:id', ApiUtil.uuidValidator(AccessControlPlanModel, true), ApiUtil.defaultModelPut(AccessControlPlanModel))
router.delete('/:id', ApiUtil.uuidValidator(AccessControlPlanModel), ApiUtil.defaultModelDelete(AccessControlPlanModel))

module.exports = router
