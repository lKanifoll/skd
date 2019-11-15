import { ipcRenderer, IpcRendererEvent } from 'electron'
import { AccessEvent } from '../models/access-event'
import { EventEmitter } from 'events'

interface Message {
  type: string
  payload: any
}

export default class MqttHandler extends EventEmitter {
  private readonly host_: string

  constructor(host: string) {
    super()
    this.host_ = host

    ipcRenderer.on('mqtt_client_' + host, (_event: IpcRendererEvent, message) => this.onEvent(message))
    ipcRenderer.send('createMqttClient', host)
  }

  public sendHardwareCommand(command: object) {
    ipcRenderer.send('mqtt_client_' + this.host_ + '_hardware_', command)
  }

  private onEvent(message: Message) {
    try {
      console.log(`New mqtt event: ${JSON.stringify(message)}`)
      this.emit(message.type, new AccessEvent(message.payload))
    } catch (err) {
      console.error(`Error handling MQTT event: ${err.message}`)
    }
  }
}
