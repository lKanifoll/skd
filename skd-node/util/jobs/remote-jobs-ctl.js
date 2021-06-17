/**
 * Remote jobs control module
 * @module util/jobs/remote-jobs-ctl
 * @see RemoteJobCtl
 * @see RemoteJobWatcher
 * @see BasicJobImpl
 * @see BiometryUpdateJob
 * @see SetLicenceJob
 */
const config = require('config')
const intel = require('intel')
const path = require('path')
const mqtt = require('mqtt')
const { v1: genUuid } = require('uuid')
const EventEmitter = require('events')
const RemoteJobWatcher = require(path.join(__dirname, './remote-job-watcher'))
const SetLicenceJob = require(path.join(__dirname, './set-licence-job'))
const BiometryUpdateJob = require(path.join(__dirname, './biometry-update-job'))
const GetConvolutionJob = require(path.join(__dirname, './get-convolution-job'))

const CTL_TOPIC = config.remote_jobs_ctl
const EVENTS_TOPIC = config.remote_jobs_exec

const log = intel.getLogger('REST.REMOTE_JOBS.CTL')
const client = mqtt.connect(config.mqtt_server)

const JOB_TYPES = {}
JOB_TYPES[SetLicenceJob.TYPE] = SetLicenceJob
JOB_TYPES[BiometryUpdateJob.TYPE] = BiometryUpdateJob
JOB_TYPES[GetConvolutionJob.TYPE] = GetConvolutionJob

/**
 * Singleton
 * New job starts with executeRemoteJob method
 * Generates events jobFinished and jobStatusChanged
 * @class RemoteJobsCtl implements remote jobs control
 * @alias RemoteJobCtl
 * @extends EventEmitter
 */
class RemoteJobsCtl extends EventEmitter {
  /** @type {string} */
  get SET_LICENCE_TYPE() { return SetLicenceJob.TYPE }

  /** @type {string} */
  get BIOMETRY_UPDATE_TYPE() { return BiometryUpdateJob.TYPE }

  /** @type {string} */
  get GET_CONVOLUTION_TYPE() { return GetConvolutionJob.TYPE }

  /**
   * Create new instance of RemoteJobCtl
   */
  constructor() {
    super()
    this.localJobs_ = []
    this.remoteJobs_ = []

    // Setup callbacks
    this.onStatusChanged_ = (status, job) => this.onLocalStatusChanged(status, job)
    this.onProgressChanged_ = (progress, job) => this.onLocalProgressChanged(progress, job)
    this.onRemoteComplete_ = remote => this.onRemoteComplete(remote)
  }

  /**
   * Execute job on specified controllers
   * @param {string}    type        - job type
   * @param {object}    options     - job options
   * @param {string[]}  controllers - controllers to execute job on
   * @param {number}    timeoutSec  - job execution timeout in seconds
   * @returns {string} remote job id
   */
  executeRemoteJob(type, options, controllers, timeoutSec = 15) {
    const request = {
      type: 'EXECUTE',
      req_id: genUuid(),
      job_type: type,
      job_options: options,
      controllers,
      master: config.serial,
    }

    const remote = new RemoteJobWatcher(type, request.req_id, controllers, options, timeoutSec)
    this.remoteJobs_.push(remote)
    remote.on('complete', this.onRemoteComplete_)

    client.publish(CTL_TOPIC, JSON.stringify(request), { qos: 2 })

    return remote.id
  }

  /**
   * Get all actual remote jobs statuses
   * @returns {object} job status
   */
  getRemoteJobsStatus() {
    return this.remoteJobs_.map(item => ({ id: item.id, status: item.status, progress: item.process }))
  }

  /**
   * Get remote job status
   * @param {string} id - job id
   * @returns {object}
   */
  getRemoteJobStatus(id) {
    const remote = this.remoteJobs_.find(item => item.id === id)
    return remote ? { status: remote.status, progress: remote.process } : null
  }

  /**
   * Start new job execution on local machine
   * @private
   * @param {string} type    - job type
   * @param {string} id      - job id
   * @param {object} options - job parameters
   */
  startNewLocalJob(type, id, options) {
    const JobClass = JOB_TYPES[type]
    if (!JobClass) {
      log.error(`Unknown job ${type}, skipping...`)
      return
    }

    try {
      const job = new JobClass(id, options)
      job.on('statusChanged', this.onStatusChanged_)
      job.on('progressChanged', this.onProgressChanged_)
      job.start()
      log.info(`Started new job ${type} ${id}`)
      this.localJobs_.push(job)
    } catch (err) {
      log.error(`Error starting job ${type} ${id}: ${err.message}`)
    }
  }

  /**
   * Handle control protocol message
   * @private
   * @param {object} event - remote jobs control event
   */
  onMessage(event) {
    switch (event.type) {
      case 'EXECUTE': // Execute remote job
        if (!event.controllers.some(item => item === config.serial)) { return }
        log.info(`Got new remote job ${event.job_type} from controller ${event.master}`)
        this.startNewLocalJob(event.job_type, event.req_id, event.job_options)
        break
      case 'STATUS':
        this.onRemoteStatusChanged(event)
        break
      default: break
    }
  }

  /**
   * Handle remote job status update
   * @private
   * @param {object} event - remote jobs status event
   */
  onRemoteStatusChanged(event) {
    const remote = this.remoteJobs_.find(item => item.id === event.req_id)
    if (!remote) { return }

    remote.onStatusUpdate(event)
    this.emit('jobStatusChanged', remote.id, remote.complete_status, remote.progress)
  }

  /**
   * Handle remote job completion
   * @private
   * @param {RemoteJobWatcher} remote - instance of remote job watcher
   */
  onRemoteComplete(remote) {
    log.info(`Remote job ${remote.type} ${remote.id} complete`)
    this.remoteJobs_ = this.remoteJobs_.filter(item => item.id !== remote.id)
    remote.off('complete', this.onRemoteComplete_)
    this.emit('jobFinished', remote.id, remote.complete_status, remote.progress)
  }

  /**
   * Send local job status udpate
   * @private
   * @param {BasicJobImpl} job - instance of one of local jobs
   */
  sendStatusUpdate(job) {
    const event = {
      type: 'STATUS',
      req_id: job.id,
      status: {
        progress: job.progress,
        start_ts: job.start_ts,
        stop_ts: job.stop_ts,
        status: job.status,
        error: job.error,
        details: job.details
      },
      controller: config.serial,
    }

    client.publish(EVENTS_TOPIC, JSON.stringify(event), { qos: 2 })
  }

  /**
   * Handle local job status update
   * @private
   * @param {string} status - local job status
   * @param {BasicJobImpl} job - instance of local job which status changed
   */
  onLocalStatusChanged(status, job) {
    log.debug(`Job ${job.type} status changed to: ${status}`)
    this.sendStatusUpdate(job)

    if (status !== 'STARTED') {
      job.off('statusChanged', this.onStatusChanged_)
      job.off('progressChanged', this.onProgressChanged_)
      this.localJobs_ = this.localJobs_.filter(item => item.id !== job.id)
    }
  }

  /**
   * Handle local job progress changed
   * @private
   * @param {number} progress - local job progress
   * @param {BasicJobImpl} job - instance of local job which progress changed
   */
  onLocalProgressChanged(progress, job) {
    log.debug(`Job ${job.type} progress changed to: ${progress}`)
    this.sendStatusUpdate(job)
  }
}

// Singleton
const ctl = new RemoteJobsCtl()

client.on('connect', () => {
  log.info(`Successfully connected to mqtt client`)
  client.subscribe([CTL_TOPIC, EVENTS_TOPIC], err => {
    if (err) { log.error(`Error subscribing to MQTT topics: ${err.message}`) }
  })
})

client.on('message', (_topic, message) => {
  try {
    const event = JSON.parse(message)
    ctl.onMessage(event)
  } catch (err) {
    log.error(`Error handling MQTT message ${message}: ${err.message}`)
  }
})

process.on('SkdClose', () => client.end())

module.exports = ctl