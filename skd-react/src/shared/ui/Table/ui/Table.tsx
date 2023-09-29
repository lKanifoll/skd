import { Paper } from '@mui/material'
import { TableProps, TableVirtuoso } from 'react-virtuoso'
import { virtuosoTableComponents } from './TableComponents'
import { column } from '../model/types/table'
import { fixedHeaderContent } from './TableHeaderContent'
import { ReactElement, useState } from 'react'
import { OrderType } from '@/shared/types/common'

interface TablePropsType<T> extends TableProps {
  data: T[]
  columns: column[]
  rowContent: (i: number, data: T) => ReactElement
  withSelect?: boolean
  withOrder?: boolean
}

export const Table = <T,>(props: TablePropsType<T>) => {
  const { data, columns, rowContent, withSelect, withOrder } = props
  const [order, setOrder] = useState<OrderType>('ask')
  const [orderBy, setOrderBy] = useState<string>()

  return (
    <Paper style={{ height: '100%', width: '100%' }}>
      <TableVirtuoso
        data={data}
        components={virtuosoTableComponents<T>()}
        fixedHeaderContent={fixedHeaderContent({
          columns,
          order,
          setOrder,
          orderBy,
          setOrderBy,
          withSelect,
          withOrder,
        })}
        itemContent={rowContent}
      />
    </Paper>
  )
}
