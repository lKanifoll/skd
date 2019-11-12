interface DeviceData {
  uuid: string,
  name: string,
  controller: string,
  address: string
}

export class Device {
  private data_: DeviceData = { uuid: '', name: '', controller: '', address: '' }

  constructor(data: DeviceData) {
    this.data_ = data
  }

  get uuid(): string { return this.data_.uuid }
  get address(): string { return this.data_.address }
}
