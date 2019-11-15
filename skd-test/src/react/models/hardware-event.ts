export interface HardwareEvent {
  timestamp: string
  type: string
  data: string | object
  device_addr: string
  subdev_addr: string
  subdev_type: string
}
