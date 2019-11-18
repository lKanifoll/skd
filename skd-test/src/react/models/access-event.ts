export interface AccessEventData {
  type: string,
  timestamp: number,
  reason: string
}

export class AccessEvent {
  private data_: AccessEventData

  constructor(data: AccessEventData) {
    this.data_ = data
  }

  get type(): string { return this.data_.type }
  get timestamp(): number { return this.data_.timestamp }
  get reason(): string { return this.data_.reason }
}
