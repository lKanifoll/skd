import { OrderType } from '@/shared/types/common'
import { TableComponents } from 'react-virtuoso'

export type VirtuosoTableComponentsType = <T>() => TableComponents<T>

export type column = {
  dataKey: string
  label?: string
  numeric?: boolean
}

export type HeaderContentPropsType = {
  columns: column[]
  order?: OrderType
  setOrder?: (order: OrderType) => void
  orderBy?: string
  setOrderBy?: (orderBy: string) => void
  withSelect?: boolean
  withOrder?: boolean
}
