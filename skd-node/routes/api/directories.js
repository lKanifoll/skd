const router = require('express').Router()
const path = require('path')
const DirectoryModel = require(path.join(__dirname, '../../nosql/directory'))
const ApiUtil = require(path.join(__dirname, './api-util'))

router.get('/', ApiUtil.defaultModelsGet(DirectoryModel))
router.get('/:id', ApiUtil.defaultModelGet(DirectoryModel))
router.post('/', ApiUtil.defaultModelPost(DirectoryModel))
router.put('/:id', ApiUtil.defaultModelPut(DirectoryModel))
router.delete('/:id', ApiUtil.defaultModelDelete(DirectoryModel))

module.exports = router
