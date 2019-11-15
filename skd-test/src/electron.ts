import { app, BrowserWindow, ipcMain, IpcMainEvent } from 'electron'
// import MqttHandler from './electron/mqtt-handler'

import * as mqtt from 'mqtt'
import { EventEmitter } from 'events'
import log from 'electron-log'

export default class MqttHandler extends EventEmitter {
  private static readonly SERIAL: string = '221177ee-f8a8-4ddb-9c9b-cbef37d2e4b1'
  private static readonly HW_TOPIC: string = '/' + MqttHandler.SERIAL + '/commands/hardware'

  private client_: any
  private topics_: string[] = [`/${MqttHandler.SERIAL}/events/+`, `/${MqttHandler.SERIAL}/commands/+`]

  constructor(host: string) {
    super()
    this.client_ = mqtt.connect('mqtt://' + host)
    this.client_.on('error', (err: Error) => console.log(`MQTT error: ${err.message}`))
    this.client_.on('connect', () => {
      log.info(`Successfully connected to MQTT server`)
      this.topics_.forEach(topic => {
        this.client_.subscribe(topic)
      })
    })

    this.client_.on('message', this.onMessage.bind(this))
  }

  sendHardwareCommand(command: object) {
    this.client_.publish(MqttHandler.HW_TOPIC, JSON.stringify(command), { qos: 2 })
  }

  onMessage(topic: string, message: string) {
    try {
      // const data = JSON.parse(message)
      if (topic.indexOf('access') !== -1) {
        this.emit('access', message)
        log.info(`Got access event: ${message}`)
      } else if (topic.indexOf('hardware') !== -1) {
        // this.emit(new AccessEvent)
      }
    } catch (err) {
      log.info(`Error message: ${err.message}`)
    }
  }
}


class SkdTest {
  private static window_ : BrowserWindow | null = null
  private static readonly mqttHandlers_: Map<string, MqttHandler> = new Map()

  public static createWindow() {
    ipcMain.on('createMqttClient', (event: IpcMainEvent, host: string) => {
      if (!this.mqttHandlers_.get(host)) {
        const handler = new MqttHandler(host)
        handler.on('access', (data: any) => event.sender.send('mqtt_client_' + host, { type: 'access', payload: data }))
        handler.on('hardware', data => event.sender.send('mqtt_client_' + host, { type: 'hardware', payload: data }))
        this.mqttHandlers_.set(host, handler)
      }
    })

    ipcMain.on('closeMqttClient', (_event: IpcMainEvent, host: string) => {
      const handler = this.mqttHandlers_.get(host)
      if (handler) {
        handler.removeAllListeners()
        this.mqttHandlers_.delete(host)
      }
    })

    this.window_ = new BrowserWindow({
      width: 1280,
      height: 720,
      webPreferences: { nodeIntegration: true }
    })

    this.window_.loadFile('index.html')
    this.window_.webContents.openDevTools()
  }
}

app.on('ready', () => SkdTest.createWindow())
