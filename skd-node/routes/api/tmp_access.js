const router = require('express').Router()
const path = require('path')
const { DateTime } = require('luxon')
const TmpAccessModel = require(path.join(__dirname, '../../nosql/tmp-access'))
const ApiUtil = require(path.join(__dirname, './api-util'))

function validateDate(req, res, next) {
  if (!DateTime.fromFormat(req.body.date, 'dd.MM.yyyy').isValid ||
      !DateTime.fromFormat(req.body.interval_from, 'h:mm').isValid ||
      !DateTime.fromFormat(req.body.interval_to, 'h:mm').isValid) {
      res.status(400).json({ success: false, message: 'Bad date and/or time format' })
      return
  }

  next()
}

router.get('/', ApiUtil.defaultModelsGet(TmpAccessModel))
router.get('/:id', ApiUtil.uuidValidator(TmpAccessModel), ApiUtil.defaultModelGet(TmpAccessModel))
router.post('/', validateDate, ApiUtil.defaultModelPost(TmpAccessModel))
router.put('/:id', validateDate, ApiUtil.uuidValidator(TmpAccessModel, true), ApiUtil.defaultModelPut(TmpAccessModel))
router.delete('/:id', ApiUtil.uuidValidator(TmpAccessModel), ApiUtil.defaultModelDelete(TmpAccessModel))

module.exports = router
