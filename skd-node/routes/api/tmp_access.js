const router = require('express').Router()
const path = require('path')
const TmpAccessModel = require(path.join(__dirname, '../../nosql/tmp-access'))
const ApiUtil = require(path.join(__dirname, './api-util'))

router.get('/', ApiUtil.defaultModelsGet(TmpAccessModel))
router.get('/:id', ApiUtil.uuidValidator(TmpAccessModel), ApiUtil.defaultModelGet(TmpAccessModel))
router.post('/', ApiUtil.defaultModelPost(TmpAccessModel))
router.put('/:id', ApiUtil.uuidValidator(TmpAccessModel, true), ApiUtil.defaultModelPut(TmpAccessModel))
router.delete('/:id', ApiUtil.uuidValidator(TmpAccessModel), ApiUtil.defaultModelDelete(TmpAccessModel))

module.exports = router
