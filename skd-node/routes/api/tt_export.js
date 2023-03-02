const router = require('express').Router()
const intel = require('intel')
const path = require('path')
const validator = require('validator')
const { DateTime, FixedOffsetZone } = require('luxon')
const AccessEventModel = require(path.join(__dirname, '../../nosql/access-event'))
const StaffModel = require(path.join(__dirname, '../../nosql/staff'))
const TimeTracker = require(path.join(__dirname, '../../util/time-tracker'))
const ApiUtil = require(path.join(__dirname, './api-util'))

function utilWrapper(func, arg) {
  return (req, res, next) => {
    func(req.ConfigModel, arg)(req, res, next)
  }
}

// Need to store boolean params to redis as strings. Because put route update data as raw req.body.
const booleanParamsToString = (req, _res, next) => {
  if(req.body.lunch_break_mode !== undefined) {
    req.body.lunch_break_mode = String(req.body.lunch_break_mode)
  }
  if(req.body.count_time_mode !== undefined) {
    req.body.count_time_mode = String(req.body.count_time_mode)
  }

  next()
}

router.get('/configs/', utilWrapper(ApiUtil.defaultModelsGet))
router.get('/configs/:id', utilWrapper(ApiUtil.uuidValidator), utilWrapper(ApiUtil.defaultModelGet))
router.post('/configs/', utilWrapper(ApiUtil.defaultModelPost))
router.put('/configs/:id', utilWrapper(ApiUtil.uuidValidator, true), booleanParamsToString, utilWrapper(ApiUtil.defaultModelPut))


router.delete('/configs/:id', utilWrapper(ApiUtil.uuidValidator), (req, res) => {
  const log = intel.getLogger('REST.API.TT_EXPORT_CONFIG.DELETE')

  req.ConfigModel.deleteById(req.params.id)
    .then(() => res.status(200).json({ success: true, message: 'OK' }))
    .catch(err => {
      log.error(`Error deleting APB export configuration ${req.params.id}: ${err.message}`)
      res.status(err.status ? err.status : 500).json({ success: false, message: err.message })
    })
})

router.get('/:uuid', async (req, res) => {
  const log = intel.getLogger('REST.API.APB_EXPORT.GET')

  const uuid = req.params.uuid.toLowerCase()
  if (!validator.isUUID(uuid)) {
    const message = `${req.params.uuid} is not a valid UUID`
    log.error(message)
    res.status(400).json({ success: false, message })
    return
  }

  log.debug(`Starting APB export with config ${req.params.uuid}`)
  let writing = false

  try {
    const config = await req.ConfigModel.findById(uuid)
    if (!config) {
      const message = `Time tracking export config ${req.params.uuid} does not exist`
      log.error(message)
      res.status(404).json({ success: false, message })
      return
    }
    config.format = req.query.format || (config.format || req.ConfigModel.DEFAULT_FORMAT)
    const isCsv = config.format === 'CSV'
    if (isCsv) { config.delimeter = config.delimeter || ';' }

    let start, end
    if (req.query.from || req.query.from == 0) {
      log.debug(`Getting time tracking export from ${typeof req.query.from}`)
      start = DateTime.fromMillis(req.query.from).setZone(FixedOffsetZone.instance(process.env.TZ_OFFSET))
      end = req.query.to ?
        DateTime.fromMillis(req.query.to).setZone(FixedOffsetZone.instance(process.env.TZ_OFFSET)) :
        DateTime.local().setZone(FixedOffsetZone.instance(process.env.TZ_OFFSET))
    } else {
      const now = DateTime.local().setZone(FixedOffsetZone.instance(process.env.TZ_OFFSET))
      start = now.startOf('day')
      end = now.endOf('day')
      switch (config.period) {
        case 'prev_day':
        start = now.minus({ days: 1 }).startOf('day')
        end = now.minus({ days: 1 }).endOf('day')
        break;
        case 'day':
        break;
        case 'prev_week':
        start = now.minus({ weeks: 1 }).startOf('week')
        end = now.minus({ weeks: 1 }).endOf('week')
        break;
        case 'week':
        start = now.startOf('week')
        end = now.endOf('week')
        break;
        case 'prev_month':
        start = now.minus({ months: 1 }).startOf('month')
        end = now.minus({ months: 1 }).endOf('month')
        break;
        case 'month':
        start = now.startOf('month')
        end = now.endOf('month')
        break;
      }
    }

    res.attachment('export.csv')

    const fields = [{ id: 'uuid', name: 'UUID' }, { id: 'user_uuid', name: 'User_UUID' }, { id: 'user_name', name: 'User_full_name' },
                    { id: 'card_code', name: 'Card_code' }, { id: 'access_point_uuid', name: 'Access_point_UUID' },
                    { id: 'access_point_name', name: 'Access_point_name' }, { id: 'from', name: 'From_zone' }, { id: 'to', name: 'To_zone' },
                    { id: 'type', name: 'Type' }, { id: 'reason', name: 'Reason' }]

    log.debug(`Getting access events in time interval: ${start.toFormat('dd.MM.yyyy HH:mm:ss')} - ${end.toFormat('dd.MM.yyyy HH:mm:ss')}`)


    let cursor = ''
    writing = true
    if (isCsv) {
      res.write('\uFEFF')
      const header = ['No', 'Date_Time', 'Pin_code', ...fields.map(fileld => fileld.name), 'Zone_control']
      if (config.additional_field) {
        header.push(config.additional_field)
      }
      res.write(header.join(config.delimeter) + '\n')
    }
    const staffFilter = config.staff_filter
    const classify = TimeTracker.getClassificationFunc(config.inner_zones, config.outer_zones)
    let id = 0
    do {
      const search = await AccessEventModel.findByTimeInterval(start.toMillis(), end.toMillis(), 50, cursor)
      cursor = search.cursor

      for(const event of search.events) {
        const eventData = event.json()
        const user = await StaffModel.findById(eventData.user_uuid)
        const userData = user.json()
        if (eventData.type !== 'EXECUTED') { continue }

        // Filter staff
        if (staffFilter.length) {
          if (!eventData.user_uuid) { continue }
          if (!user) { continue }

          let accepted = true
          for (const filter of staffFilter) {
            const data = userData[filter.prop_name]
            if (!filter.prop_values.find(value => value == data)) { accepted = false; break }
          }

          if (!accepted) { continue }
        }

        // Analyze exit/entrance
        eventData.access_type = classify(eventData, config.inner_zones, config.outer_zones)
        if (!eventData.access_type) { continue }

        ++id
        if (isCsv) {
          const out = [id.toString(), DateTime.fromMillis(eventData.timestamp).setZone(FixedOffsetZone.instance(process.env.TZ_OFFSET)).toFormat('dd.MM.yyyy HH:mm:ss'), eventData.pin]
          out.push(...fields.map(field => eventData[field.id]))
          out.push(eventData.access_type)
          if (config.additional_field) {
            out.push(userData[config.additional_field])
          }
          res.write(out.join(config.delimeter) + '\n')
        } else {
          const out = {
            'No': id.toString(),
            'Date_Time': DateTime.fromMillis(eventData.timestamp).setZone(FixedOffsetZone.instance(process.env.TZ_OFFSET)).toFormat('dd.MM.yyyy HH:mm:ss'),
            'Pin_code': eventData.pin,
            'Zone_control': eventData.access_type
          }
          fields.forEach(field => out[field.name] = eventData[field.id])
          const additionalField = config.additional_field
          if (additionalField) {
            out[additionalField] = userData[additionalField]
          }
          res.write(JSON.stringify(out) + '\n')
        }
      }
    } while(cursor)

    res.status(200).end()
  } catch (err) {
    log.error(`Error while APB export ${uuid}: ${err.message}`)
    if (writing) {
      res.status(500).end()
    } else {
      res.status(err.status ? err.status : 500).json({ success: false, message: err.message })
    }
  }
})

module.exports = router
