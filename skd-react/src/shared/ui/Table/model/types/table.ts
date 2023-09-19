import { TableComponents } from 'react-virtuoso'

export type VirtuosoTableComponentsType = <T>() => TableComponents<T>

export type column = {
  dataKey: string
  label?: string
  numeric?: boolean
}

export type HeaderContentPropsType = {
  columns: column[]
}
