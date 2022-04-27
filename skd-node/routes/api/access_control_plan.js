const router = require('express').Router()
const path = require('path')
const AccessControlPlanModel = require('../../nosql/access-control-plan.js')
const ApiUtil = require(path.join(__dirname, './api-util'))

// Проверка на существование плана локации
async function checkLocationForExists(req, res, next) {
  const plans = await AccessControlPlanModel.readAll()
  for (const plan of plans) {
    const data = plan.json()
    if (data.floor === req.body.floor && data.building === req.body.building) {
      return res.status(500).json({
        success: false,
        message: `План для локации ${req.body.building} - ${req.body.floor} уже существует`
      })
    }
  }
  next()
}

router.get('/', ApiUtil.defaultModelsGet(AccessControlPlanModel))
router.post('/', checkLocationForExists, ApiUtil.defaultModelPost(AccessControlPlanModel))
router.get('/:id', ApiUtil.uuidValidator(AccessControlPlanModel), ApiUtil.defaultModelGet(AccessControlPlanModel))
router.put('/:id', ApiUtil.uuidValidator(AccessControlPlanModel, true), ApiUtil.defaultModelPut(AccessControlPlanModel))
router.delete('/:id', ApiUtil.uuidValidator(AccessControlPlanModel), ApiUtil.defaultModelDelete(AccessControlPlanModel))

module.exports = router
