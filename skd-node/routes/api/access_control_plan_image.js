const router = require('express').Router()
const validator = require('validator')
const intel = require('intel')
const PlanImageModel = require('../../nosql/access-control-plan-image')
const AccessControlPlanModel = require('../../nosql/access-control-plan')
const AccessControlPlanImageModel = require('../../nosql/access-control-plan-image')
const ImageManagerModel = require('../../nosql/image-manager')
const EventSender = require('../../util/event-sender')

const sendAuditEvent = (planModel, user) => {
	EventSender.sendEvent({
		reason: EventSender.EVENT_TYPE_MODIFY_DATA,
		object_type: PlanImageModel.TYPE,
		object_id: planModel.uuid,
		object_name: `PlanImage ${planModel.name}`,
		author_id: user.login,

		object_uuid: planModel.uuid,
		author_role: user.role,
		author_login: user.login,
		author_name: user.author_full_name,
		author_link: user.author_link,
		author_image: user.author_image
	})
}

/**
 * Get existing access control plan image
 */
router.get('/:uuid', (req, res) => {
	const log = intel.getLogger('REST.API.PLAN_IMAGES.GET')

	if (!validator.isUUID(req.params.uuid)) {
		const message = `${req.params.uuid} is not a valid UUID`
		log.error(`Error getting access control plan image: ${message}`)
		res.status(400).json({ success: false, message: message })
		return
	}

	log.verbose(`Getting access control plan image ${req.params.uuid}`)

	PlanImageModel.findById(req.params.uuid)
		.then(image => {
			log.debug(`Found access control plan image ${req.params.uuid}`)
			res.status(200).json(image.json())
		})
		.catch(err => {
			err.status = err.status || 500
			err.status === 404 ?
				log.warn(`Access control plan image ${req.params.uuid} does not exist`) :
				log.error(`Error getting access control plan image ${req.params.uuid}: ${err.message}`)
			res.status(err.status).json({ success: false, message: err.message })
		})
})

/**
 * Add new access control plan image
 */
router.post('/', (req, res) => {
	const log = intel.getLogger('REST.API.PLAN_IMAGES.POST')

	if (!validator.isUUID(req.body.uuid)) {
		const message = `${req.body.uuid} is not a valid UUID`
		log.error(`Error posting new access control plan image: ${message}`)
		res.status(400).json({ success: false, message: message })
		return
	}

	log.debug(`Posting new access control plan image ${req.body.uuid} of size ${req.body.image_data.length}`)

	const image = new PlanImageModel(req.body)
	image.create()
		.then(() => {
			// Generate audit event
			// eslint-disable-next-line promise/no-nesting
			AccessControlPlanModel.findById(req.body.uuid)
				.then(planModel => sendAuditEvent(planModel, req.user))
				.catch(err => log.error(`Error getting access control plan image owner to send audit event: ${err.message}`))

			log.info(`Successfully added new access control plan image ${req.body.uuid} of size ${req.body.image_data.length}`)
			res.status(201).json({ success: true, message: 'OK' })
		})
		.catch(err => {
			err.status = err.status || 500
			log.error(`Error posting new access control plan image ${req.body.uuid}: ${err.message}`)
			res.status(err.status).json({ success: false, message: err.message })
		})
})

/**
 * Add new access control plan image
 */
router.post('/compress', async (req, res) => {
	const log = intel.getLogger('REST.API.PLAN_IMAGES.POST.COMPRESS_IMAGES')

	const point_uuid_list = await AccessControlPlanImageModel.readAllIds()

	const access_control_plan_image_list = await AccessControlPlanImageModel.readList(point_uuid_list)

	for (let i = 0; i < access_control_plan_image_list.length; ++i) {
		const uuid = access_control_plan_image_list[i].data_.uuid
		const image = access_control_plan_image_list[i].data_.image_data
		const buffer = Buffer.from(image.replace(/^data:image\/jpeg;base64,/, ''), 'base64')
		const image_size = buffer.length / 1000000

		if (image_size < 2) continue

		const compressed_image = await ImageManagerModel.compressImage(buffer)

		await PlanImageModel.updateData(uuid, compressed_image)
			.then(modified => {
				if (modified) {
					// eslint-disable-next-line promise/no-nesting
					AccessControlPlanModel.findById(uuid)
						.then(planModel => sendAuditEvent(planModel, req.user))
						.catch(err => log.error(`Error getting access control plan image to send audit event: ${err.message}`))
				}
				log.info(`Successfully updated access control plan image ${uuid}`)
			})
	}
	res.status(201).json({ success: true, message: 'OK' })
})

/**
 * Update access control plan image
 */
router.put('/:uuid', (req, res) => {
	const log = intel.getLogger(`REST.API.PLAN_IMAGES.PUT.${req.params.uuid}`)

	if (!validator.isUUID(req.params.uuid)) {
		const message = `${req.params.uuid} is not a valid UUID`
		log.error(`Error posting new access control plan image: ${message}`)
		res.status(400).json({ success: false, message: message })
		return
	}

	log.debug(`Updating access control plan image ${req.params.uuid} by new data of size ${req.body.image_data.length}`)
	PlanImageModel.updateData(req.params.uuid, req.body.image_data)
		.then(modified => {
			if (modified) {
				// Generate audit event
				// eslint-disable-next-line promise/no-nesting
				AccessControlPlanModel.findById(req.params.uuid)
					.then(planModel => sendAuditEvent(planModel, req.user))
					.catch(err => log.error(`Error getting access control plan image to send audit event: ${err.message}`))
			}

			log.info(`Successfully updated access control plan image ${req.params.uuid}`)
			res.status(200).json({ success: true, message: 'OK' })
		})
		.catch(err => {
			err.status = err.status || 500
			log.error(`Error updating access control plan image ${req.params.uuid}: ${err.message}`)
			res.status(err.status).json({ success: false, message: err.message })
		})
})

/**
 * Delete access control plan image by UUID
 */
router.delete('/:uuid', (req, res) => {
	const log = intel.getLogger(`REST.API.PLAN_IMAGES.DELETE.${req.params.uuid}`)

	if (!validator.isUUID(req.params.uuid)) {
		const message = `${req.params.uuid} is not a valid UUID`
		log.error(`Error deleting access control plan image: ${message}`)
		res.status(400).json({ success: false, message: message })
		return
	}

	log.debug(`Deleting image ${req.params.uuid}`)

	PlanImageModel.deleteById(req.params.uuid)
		.then(() => {
			// Generate audit event
			// eslint-disable-next-line promise/no-nesting
			AccessControlPlanModel.findById(req.params.uuid)
				.then(planModel => { if (planModel) { sendAuditEvent(planModel, req.user) } })
				.catch(err => log.error(`Error getting access control plan image to send audit event: ${err.message}`))

			log.info(`Successfully deleted access control plan image ${req.params.uuid}`)
			res.status(200).json({ success: true, message: 'OK' })
		})
		.catch(err => {
			err.status = err.status || 500
			log.error(`Error deleting access control plan image ${req.params.uuid}: ${err.message}`)
			res.status(err.status).json({ success: false, message: err.message })
		})
})

module.exports = router
