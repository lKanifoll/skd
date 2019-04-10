const router = require('express').Router()

router.get('/status', (_req, res) => {
  res.status(501).json({ success: false, message: 'Method not implemented' })
})

router.post('/', (_req, res) => {
  res.status(501).json({ success: false, message: 'Method not implemented' })
})

module.exports = router
