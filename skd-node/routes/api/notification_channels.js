const router = require('express').Router()
const NotificationChannelsModel = require('../../nosql/notification-channels')
const ApiUtil = require('./api-util')

router.get('/', ApiUtil.defaultModelsGet(NotificationChannelsModel))
router.get('/:id', ApiUtil.defaultModelGet(NotificationChannelsModel))
router.post('/', ApiUtil.defaultModelPost(NotificationChannelsModel))
router.put('/:id', ApiUtil.defaultModelPut(NotificationChannelsModel))
router.delete('/:id', ApiUtil.defaultModelDelete(NotificationChannelsModel))

module.exports = router
