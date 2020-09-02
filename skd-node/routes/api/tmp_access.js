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

function validateUuids(req, res, next) {
  let wrongParams = ''

  if (!(req.body.uuid = ApiUtil.validateUuid(req.body.uuid)))
    wrongParams += req.body.uuid

  if (!(req.body.user_uuid = ApiUtil.validateUuid(req.body.user_uuid)))
    wrongParams += ` & ${req.body.user_uuid}`

  for (let i=0; i<req.body.access_points.length; i++) {
    if (!(req.body.access_points[i] = ApiUtil.validateUuid(req.body.access_points[i]))) {
      wrongParams += ` & ${req.body.access_points[i]}`
      break
    }
  }

  if (wrongParams !== '') {
    TmpAccessModel.LOG.error(`Bad id for ${TmpAccessModel.MODEL_DESCRIPTION}: "${wrongParams}"`)
    res.status(400).json({ success: false, message: `Bad id parameter (${wrongParams})` })
    return
  }

  next()
}

router.get('/', ApiUtil.defaultModelsGet(TmpAccessModel))
router.get('/by_user/:id', ApiUtil.uuidValidator(TmpAccessModel), ApiUtil.getModelsByForeignKey(TmpAccessModel, TmpAccessModel.findByForeignKeys, 'tmp_access_by_user:'))
router.get('/by_date/:date', ApiUtil.getModelsByForeignKey(TmpAccessModel, TmpAccessModel.findByForeignKeys, 'tmp_access_by_date:'))
router.get('/by_user_and_date/:id/:date', ApiUtil.getModelsByForeignKey(TmpAccessModel, TmpAccessModel.findByForeignKeys, 'tmp_access_by_user_and_date:'))
router.get('/:id', ApiUtil.uuidValidator(TmpAccessModel), ApiUtil.defaultModelGet(TmpAccessModel))
router.post('/', validateUuids, validateDate, ApiUtil.defaultModelPost(TmpAccessModel))
router.put('/:id', validateDate, ApiUtil.uuidValidator(TmpAccessModel, true), ApiUtil.defaultModelPut(TmpAccessModel))
router.delete('/:id', ApiUtil.uuidValidator(TmpAccessModel), ApiUtil.defaultModelDelete(TmpAccessModel))

module.exports = router