import { app, BrowserWindow, ipcMain, IpcMainEvent } from 'electron'
import MqttHandler from './electron/mqtt-handler'
import log from 'electron-log'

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

        ipcMain.on('mqtt_client_' + host + '_hardware_', (_event: IpcMainEvent, command: object) => {
          log.debug(`Sending hardware command: ${JSON.stringify(command)}`)
          handler.sendHardwareEvent(command)
        })
      }
    })

    ipcMain.on('closeMqttClient', (_event: IpcMainEvent, host: string) => {
      const handler = this.mqttHandlers_.get(host)
      if (handler) {
        handler.removeAllListeners()
        this.mqttHandlers_.delete(host)
        ipcMain.removeAllListeners('mqtt_client_' + host + '_hardware_')
      }
    })

    this.window_ = new BrowserWindow({
      width: 1280,
      height: 720,
      webPreferences: { nodeIntegration: true }
    })

    this.window_.loadFile('../index.html')
    this.window_.webContents.openDevTools()
  }
}

app.on('ready', () => SkdTest.createWindow())
