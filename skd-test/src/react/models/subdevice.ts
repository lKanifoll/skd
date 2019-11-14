export interface SubdeviceData {
  type: string,
  name: string,
  address: string,
  access_point: string
}

export class Subdevice {
  private data_: SubdeviceData = { type: '', name: '', address: '', access_point: '' }

  constructor(data: SubdeviceData) {
    this.data_ = data
  }

  get type(): string { return this.data_.type }
  get name(): string { return this.data_.name }
  get address(): string { return this.data_.address }
}
