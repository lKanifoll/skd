const router = require('express').Router()
const path = require('path')
const StaffPropertiesModel = require(path.join(__dirname, '../../nosql/staff-properties'))

router.get('/', (_req, res) => {
  StaffPropertiesModel.readAll()
    .then(props => {
      res.status(200).json(props.map(prop => prop.json()))
    })
    .catch(err => {
      res.status(500).json({ success: false, message: err.message })
    })
})

router.post('/', (_req, res) => {
  res.status(501).json({ success: false, message: 'Method not implemented' })
})

module.exports = router
