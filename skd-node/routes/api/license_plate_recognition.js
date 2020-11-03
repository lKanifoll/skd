const router = require('express').Router()
const path = require('path')
const LicensePlateRecognitionModel = require(path.join(__dirname, '../../nosql/license_plate_recognition'))
const ApiUtil = require(path.join(__dirname, './api-util'))

router.get('/', ApiUtil.defaultModelsGet(LicensePlateRecognitionModel))
router.get('/:id', ApiUtil.uuidValidator(LicensePlateRecognitionModel), ApiUtil.defaultModelGet(LicensePlateRecognitionModel))
router.get('/by_controller/:id', ApiUtil.getModelsByForeignKey(LicensePlateRecognitionModel, 'lpr_by_controller:'))
router.post('/', ApiUtil.defaultModelPost(LicensePlateRecognitionModel))
router.put('/:id', ApiUtil.uuidValidator(LicensePlateRecognitionModel, true), ApiUtil.defaultModelPut(LicensePlateRecognitionModel))
router.delete('/:id', ApiUtil.uuidValidator(LicensePlateRecognitionModel), ApiUtil.defaultModelDelete(LicensePlateRecognitionModel))

module.exports = router