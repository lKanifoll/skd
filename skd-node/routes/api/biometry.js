const router = require('express').Router()
const path = require('path')
const BiometryModel = require(path.join(__dirname, '../../nosql/biometry'))
const ApiUtil = require(path.join(__dirname, './api-util'))

router.get('/', ApiUtil.defaultModelsGet(BiometryModel))
router.get('/models', (_req, res) => res.status(200).json(BiometryModel.MODELS))
router.get('/:id', ApiUtil.uuidValidator(BiometryModel), ApiUtil.defaultModelGet(BiometryModel))
router.post('/', ApiUtil.defaultModelPost(BiometryModel))
router.put('/:id', ApiUtil.uuidValidator(BiometryModel, true), ApiUtil.defaultModelPut(BiometryModel))
router.delete('/:id', ApiUtil.uuidValidator(BiometryModel), ApiUtil.defaultModelDelete(BiometryModel))

module.exports = router