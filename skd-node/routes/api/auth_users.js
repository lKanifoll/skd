const router = require('express').Router()
const intel = require('intel')

/**
 * Get all auth users
 */
router.get('/', (_req, res) => {
  res.status(501).json({ success: false, message: 'Method not implemeted' })
})

/**
 * Get auth user by login
 * @type {Boolean}
 */
router.get('/:login', (_req, res) => {
  res.status(501).json({ success: false, message: 'Method not implemeted' })
})

/**
 * Add new auth user
 */
router.post('/', (_req, res) => {
  res.status(501).json({ success: false, message: 'Method not implemeted' })
})

/**
 * Update auth user data
 */
router.put('/:login', (_req, res) => {
  res.status(501).json({ success: false, message: 'Method not implemeted' })
})

/**
 * Delete auth user
 */
router.delete('/:login', (_req, res) => {
  res.status(501).json({ success: false, message: 'Method not implemeted' })
})

module.exports = router
