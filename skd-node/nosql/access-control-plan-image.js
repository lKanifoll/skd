/**
 * PlanImage model module
 * @module nosql/image
 * @see ImageModel
 */

const config = require('config')
const intel = require('intel')
const path = require('path')
const fs = require('fs')
const crypto = require('crypto')
const Util = require(path.join(__dirname, './util'))
const LuaLoader = require(path.join(__dirname, '../util/lua-loader'))
const RequestError = require(path.join(__dirname, '../util/request-error'))
const replicator = require(path.join(__dirname, '../util/replicator'))
const dbManager = require(path.join(__dirname, '../util/redis-manager'))

const log = intel.getLogger('REST.MODEL.IMAGE')
const imagesPath = config.images_path || path.join(process.cwd(), './plan-images')
const db = dbManager.createConnection(config.redis_main, log)

// Create images directory if it does not exist
log.info(`Using images directory ${imagesPath}`)
fs.mkdir(imagesPath, { recursive: true }, err => {
	if (err) { log.error(`Error creating images directory: ${err.message}`) }
})

/**
 * @class ImageModel implements image in data base
 * @alias ImageModel
 */
class PlanImageModel {
	/**
	 * @typedef PlanImageModel.ImageParameters
	 * @type {object}
	 * @property {string} uuid       - access control plan image UUID
	 * @property {string} image_data - access control plan image encoded in Base64
	 */

	/**
	 * Audit object type
	 * @type {string}
	 * @readonly
	 */
	static get TYPE() { return 'plan_images' }

	/**
	 * Models list key in db
	 * @type {string}
	 */
	// static get LIST_KEY() { return 'staff_all' }
	static get LIST_KEY() { return 'plan_image_all' }

  /**
   * Models keys namespace in db
   * @type {string}
   * @readonly
   */
  static get DB_NAMESPACE() { return 'plan_image:' }

	/**
	 * Images files directory
	 * @type {string}
	 */
	static get IMAGES_FILES_DIR() { return imagesPath }

	/**
	 * Get all images UUIDs
	 * @return {Promise<string[]>} - images UUIDs list
	 */
	// static readAllIds() {
	// 	return Util.readModelList(db, 'staff_all')
	// }


  /**
   * Model creation redis script
   * @type {string}
   * @readonly
   */
  static get CREATE_SCRIPT() { return 'access-control-plan-image/create.lua' }

  /**
   * Model update redis script
   * @type {string}
   * @readonly
   */
  static get UPDATE_SCRIPT() { return 'access-control-plan-image/update.lua' }

  /**
   * Model deletion redis script
   * @type {string}
   * @readonly
   */
  static get DELETE_SCRIPT() { return 'access-control-plan-image/delete.lua' }


  /**
	 * Read list of access control plan images
	 * @param  {string[]} images - access control plan images UUIDs list
	 * @return {Promise<PlanImageModel[]>}       promise with read models array
	 */
	static async readList(images) {
		let models = await Util.readModels(db, images.map(uuid => `${this.DB_NAMESPACE}${uuid}`), PlanImageModel, 'access control plan image')
		models = models.filter(model => model !== null)

		await Promise.all(models.map(model => {
			if (model.image_data) { return }
			return model.readImage()
		}))

		return models
	}

	/**
	 * Find and read access control plan image in db by UUID
	 * @param  {string} uuid - access control plan image UUID
	 * @return {Promise<PlanImageModel>}      promise with access control plan image model
	 */
	static async findById(uuid) {
		const model = await new Promise((resolve, reject) => {
			db.hgetall(`${this.DB_NAMESPACE}${uuid}`, (err, res) => {
				if (err) { return reject(new Error(`Error getting access control plan image data from db: ${err}`)) }
				if (!res) { return reject(new RequestError(404, `Access control plan image ${uuid} does not exist`)) }
				resolve(new PlanImageModel(res))
			})
		})

		if (!model.image_data) { await model.readImage() }

		return model
	}

	/**
	 * Read access control plan image revision id from db
	 * @param  {string} uuid - access control plan image UUID
	 * @return {Promise<number>}      promise with revision id
	 */
	static readRevision(uuid) {
		return new Promise((resolve, reject) => {
			db.hget(`${this.DB_NAMESPACE}${uuid}`, 'rev_id', (err, res) => {
				if (err) { return reject(new Error(`Error loading access control plan image ${uuid} revision: ${err}`)) }
				if (res === null) { return resolve(0) }
				const revision = Number.parseInt(res, 10)
				if (isNaN(revision)) { return reject(new Error(`Bad access control plan image data revision id: ${res}`)) }
				resolve(revision)
			})
		})
	}

	/**
	 * Update access control plan image data
	 * @param  {string} uuid       - image UUID
	 * @param  {string} image_data - image encoded in Base64
	 * @return {Promise<boolean>}  - promise with flag indicating if image was actually modified
	 */
	static async updateData(uuid, image_data) {
		const sha = LuaLoader.getScriptSha(this.UPDATE_SCRIPT)
		// const sha = LuaLoader.getScriptSha('access-control-plan-image/update.lua')
		if (!sha) { throw new Error(`${this.UPDATE_SCRIPT} sha1 was not found`) }

		const meta = await new Promise((resolve, reject) => {
			db.hmget(`${this.DB_NAMESPACE}${uuid}`, 'path', 'rev_id', 'hash', (err, res) => {
				if (err) { return reject(new Error(`Error getting access control plan image data from db: ${err}`)) }
				resolve(res)
			})
		})
		const oldPath = meta[0]
		const rev_id = Number.parseInt(meta[1], 10) + 1
		const oldHash = meta[2]
		const newPath = PlanImageModel.generateImagePath(uuid)
		const newHash = crypto.createHash('sha256').update(image_data).digest('hex')

		// If image is the same, skip updating it
		if (oldHash === newHash) {
			log.debug(`New access control plan access control plan image data is the same as old for ${uuid}, skipping rewriting data`)
			return false
		}

		if (oldPath && oldPath !== newPath) {
			log.debug(`Removing old access control plan image file: ${oldPath}`)
			await PlanImageModel.removeImageFile(oldPath)
		}

		const ok = await new Promise((resolve, reject) => {
			db.evalsha(sha, 2, uuid, rev_id, newPath, newHash, (err, res) => {
				if (err) { return reject(new Error(`Error updating access control plan image ${uuid}: ${err}`)) }
				resolve(res)
			})
		})

		if (!ok) {
			throw new RequestError(404, `Access control plan image ${uuid} does not exist`)
		}

		const model = new PlanImageModel({ uuid, image_data, path: newPath })
		await model.writeImage()

    // replicator.replicate('access-control-plan-image/update.lua', [uuid, rev_id], [newPath, newHash, image_data])
    replicator.replicate(this.UPDATE_SCRIPT, [uuid, rev_id], [newPath, newHash, image_data])
			.catch(err => log.error(`Error replicating ${this.UPDATE_SCRIPT}: ${err.message}`))

		return true
	}

	/**
	 * Delete access control plan image from db and disk
	 * @param  {string} uuid - access control plan image UUID
	 * @return {Promise}      empty promise
	 */
	static async deleteById(uuid, skipReplica = false) {
		const sha = LuaLoader.getScriptSha(this.DELETE_SCRIPT)
		// const sha = LuaLoader.getScriptSha('access-control-plan-image/delete.lua')
		if (!sha) { throw new Error(`${this.DELETE_SCRIPT} sha1 was not found`) }

		const path = await new Promise((resolve, reject) => {
			db.hget(`${this.DB_NAMESPACE}${uuid}`, 'path', (err, res) => {
				if (err) { return reject(new Error(`Error getting access control plan image path from db: ${path}`)) }
				resolve(res)
			})
		})

		if (path) { await PlanImageModel.removeImageFile(path) }

		return new Promise((resolve, reject) => {
			db.evalsha(sha, 1, uuid, (err, res) => {
				if (err) { reject(new Error(`Error deleting access control plan image data from db: ${err}`)); return }
				if (res === null) { reject(new RequestError(404, `Access control plan image ${uuid} does not exist`)); return }
				if (!skipReplica) {
					// replicator.replicate('image/delete.lua', [uuid], [])
					replicator.replicate(this.DELETE_SCRIPT, [uuid], [])
						.catch(err => log.error(`Error replicating ${this.DELETE_SCRIPT}: ${err.message}`))
				}
				resolve()
			})
		})
	}

	/**
	 * Remove access control plan image file from disk (unlink)
	 * @param  {string} path - access control plan image file path
	 * @return {Promise} empty promise
	 */
	static async removeImageFile(path) {
		// Skip unlink if file does not exist, otherwise ulink will throw an error
		const exists = await new Promise(resolve => {
			fs.access(path, fs.constants.F_OK, err => {
				if (err) { resolve(false) }
				else { resolve(true) }
			})
		})
		if (!exists) { return }

		return new Promise((resolve, reject) => {
			fs.unlink(path, err => {
				if (err) { return reject(new Error(`Error removing access control plan image: ${err.message}`)) }
				resolve()
			})
		})
	}

	/**
	 * Generate access control plan image file path
	 * @param  {string} uuid - access control plan image UUID
	 * @return {string}      access control plan image file path according to configuration
	 */
	static generateImagePath(uuid) {
		return imagesPath + `/${uuid}.img`
	}

	/**
	 * Create new PlanImageModel instance
	 * @param {PlanImageModel.ImageParameters} data - access control plan image data
	 */
	constructor(data) {
		this.data_ = data
		this.path_ = this.data_.path || ''
		delete this.data_.path
		delete this.data_.hash
	}

	/** @type {string} */
	get uuid() { return this.data_.uuid }

	/** @type {string} */
	get image_data() { return this.data_.image_data }

	/** @type {string} */
	get path() { return this.path_ }

	/** @type {string} */
	set image_data(value) { this.data_.image_data = value }

	/** @type {string} */
	set path(value) { this.path_ = value }

	/** @type {number|string|undefined} */
	get rev_id() { return this.data_.rev_id }

	/**
	 * Set access control plan image data replication revision
	 * @param {number|string} revision - access control plan image revision
	 * @returns {Promise} empty promise on success
	 */
	setRevision(revision) {
		return new Promise((resolve, reject) => {
			db.hset(`${this.constructor.DB_NAMESPACE}${this.uuid}`, 'rev_id', revision, err => {
				if (err) { return reject(new Error(`Error setting revision to access control plan image ${this.uuid}: ${err.message}`)) }
				resolve()
			})
		})
	}

	/**
	 * Create access control plan image record in data base
	 * @return {Promise} empty promise
	 */
	async create() {
		// const sha = LuaLoader.getScriptSha('access-control-plan-image/create.lua')
		const sha = LuaLoader.getScriptSha(this.constructor.CREATE_SCRIPT)
		if (!sha) { throw new Error(`${this.constructor.CREATE_SCRIPT} sha1 was not found`) }

		this.path = PlanImageModel.generateImagePath(this.uuid)
		const hash = crypto.createHash('sha256').update(this.image_data).digest('hex')

		const res = await new Promise((resolve, reject) => {
			db.evalsha(sha, 1, this.uuid, this.path, hash, (err, res) => {
				if (err) { return reject(new Error(`Error creating access control plan image ${this.uuid}: ${err}`)) }
				resolve(res)
			})
		})

		if (!res) {
			throw new RequestError(409, `Access control plan image ${this.uuid} already exists`)
		}

		if (Array.isArray(res) && res[0] === 'error') {
			throw new RequestError(400, res[1])
		}

		try {
			await this.writeImage()
		} catch (err) {
			log.error(err.message)
			await PlanImageModel.deleteById(this.uuid)
			throw err
		}

		// replicator.replicate('access-control-plan-image/create.lua', [this.uuid], [this.path, hash, this.image_data])
		replicator.replicate(this.constructor.CREATE_SCRIPT, [this.uuid], [this.path, hash, this.image_data])
			.catch(err => log.error(`Error replicating ${this.constructor.CREATE_SCRIPT}: ${err.message}`))
	}

	/**
	 *
	 * @returns {Promise<void>}
	 */
	async update(data) {
		await PlanImageModel.updateData(this.uuid, data.image_data)
	}

	/**
	 * Write access control plan image on disk
	 * @return {Promise} empty promise
	 */
	writeImage() {
		return new Promise((resolve, reject) => {
			fs.writeFile(this.path, this.image_data, err => {
				if (err) { return reject(new Error(`Error writing access control plan image on disk: ${err.message}`)) }
				resolve()
			})
		})
	}

	/**
	 * Read access control plan image from disk
	 * @return {Promise} empty promise
	 */
	readImage() {
		return new Promise((resolve, reject) => {
			fs.readFile(this.path, 'utf-8', (err, data) => {
				if (err) { return reject(new Error(`Error reading access control plan image from disk: ${err.message}`)) }
				this.image_data = data.toString()
				resolve()
			})
		})
	}

	/**
	 * Get access control plan image data as JSON object
	 * @return {object} access control plan image data JSON representation
	 */
	json() {
		delete this.data_.rev_id
		return this.data_
	}
}

module.exports = PlanImageModel
