export interface GetInfinitePagesInterface<T> {
  nextId?: number
  previousId?: number
  data: T
  count: number
}

export type QueryKeyT = [string, object | undefined]
