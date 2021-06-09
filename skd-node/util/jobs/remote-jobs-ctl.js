const config = require('config')
const intel = require('intel')
const path = require('path')
const mqtt = require('mqtt')
const { v1: genUuid } = require('uuid')
const EventEmitter = require('events')
const { emit } = require('process')
const RemoteJobState = require(path.join(__dirname, './remote-job-state'))
const SetLicenceJob = require(path.join(__dirname, './set-licence-job'))

const CTL_TOPIC = `/${config.serial}${config.remote_jobs_ctl}`
const EVENTS_TOPIC = `/${config.serial}${config.remote_jobs_exec}`

const log = intel.getLogger('REST.REMOTE_JOBS.CTL')
const client = mqtt.connect(config.mqtt_server)

const JOB_TYPES = {}
JOB_TYPES[SetLicenceJob.TYPE] = SetLicenceJob

class RemoteJobsCtl extends EventEmitter {
  get SET_LICENCE_TYPE() { return SetLicenceJob.TYPE }

  constructor() {
    super()
    this.localJobs_ = []
    this.remoteJobs_ = []
    this.onStatusChanged_ = (status, job) => this.onLocalStatusChanged(status, job)
    this.onProgressChanged_ = (progress, job) => this.onLocalProgressChanged(progress, job)
    this.onRemoteComplete_ = remote => this.onRemoteComplete(remote)
  }

  executeRemoteJob(type, options, controllers, timeoutSec = 10000) {
    const request = {
      type: 'EXECUTE',
      req_id: genUuid(),
      job_type: type,
      job_options: options,
      controllers,
      master: config.serial,
    }

    const remote = new RemoteJobState(type, request.req_id, controllers, options, timeoutSec)
    this.remoteJobs_.push(remote)
    remote.on('complete', () => this.onRemoteComplete_)

    client.publish(CTL_TOPIC, JSON.stringify(request), { qos: 2 })

    return remote.id
  }

  getRemoteJobsStatus() {
    return this.remoteJobs_.map(item => ({ status: item.status, progress: item.process }))
  }

  getRemoteJobStatus(id) {
    const remote = this.remoteJobs_.find(item => item.id === id)
    return remote ? { status: remote.status, progress: remote.process } : null
  }

  startNewLocalJob(type, id, options) {
    const JobClass = JOB_TYPES[type]
    if (!JobClass) {
      log.error(`Unknown job ${type}, skipping...`)
      return
    }

    try {
      const job = new JobClass(id, options)
      job.on('statusChanged', this.onStatusChanged_)
      job.start()
      log.info(`Started new job ${type}`)
      this.localJobs_.push(job)
    } catch (err) {
      log.error(`Error starting job ${type}: ${err.message}`)
    }
  }

  onMessage(event) {
    switch (event.type) {
      case 'EXECUTE': // Execute remote job
        if (!event.controllers.some(item => item === config.serial)) { return }
        log.info(`Got new remote job ${event.job_type} from controller ${event.master}`)
        this.startNewLocalJob(event.job_type, event.req_id, event.job_options)
        break
      case 'CANCEL': // Cancel remote job
        break
      case 'STATUS':
        this.onRemoteStatusChanged()
        break
      default: break
    }
  }

  onRemoteStatusChanged(event) {
    const remote = this.remoteJobs_.find(item => item.id === event.req_id)
    if (!remote) { return }

    remote.onStatusUpdate(event)
  }

  onRemoteComplete(remote) {
    log.info(`Remote job ${remote.type} ${remote.id} complete`)
    this.remoteJobs_ = this.remoteJobs_.filter(item => item.id !== remote.id)
    remote.off()
    emit('jobFinished', job.id, job.complete_status)
  }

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
      },
      controller: config.serial,
    }

    client.publish(EVENTS_TOPIC, JSON.stringify(event), { qos: 2 })
  }

  onLocalStatusChanged(status, job) {
    log.debug(`Job ${job.type} status changed to: ${status}`)
    this.sendStatusUpdate(job)

    if (status !== 'STARTED') {
      job.off('statusChanged', this.onStatusChanged_)
      this.localJobs_ = this.localJobs_.filter(item => item.id !== job.id)
    }
  }

  onLocalProgressChanged(progress, job) {
    log.debug(`Job ${job.type} progress changed to: ${progress}`)
    this.sendStatusUpdate(job)
  }
}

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
    log.error(`Error handling MQTT message ${message}`)
  }
})

process.on('SkdClose', () => client.end())

module.exports = ctl