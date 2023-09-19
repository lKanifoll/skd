import { Paper } from '@mui/material'
import { TableProps, TableVirtuoso } from 'react-virtuoso'
import { virtuosoTableComponents } from './TableComponents'
import { column } from '../model/types/table'
import { fixedHeaderContent } from './TableHeaderContent'
import { ReactElement } from 'react'

interface TablePropsType<T> extends TableProps {
  data: T[]
  columns: column[]
  rowContent: (i: number, data: T) => ReactElement
}

export const Table = <T extends object>(props: TablePropsType<T>) => {
  const { data, columns, rowContent } = props

  return (
    <Paper style={{ height: '100%', width: '100%' }}>
      <TableVirtuoso
        data={data}
        components={virtuosoTableComponents<T>()}
        fixedHeaderContent={fixedHeaderContent({ columns })}
        itemContent={rowContent}
      />
    </Paper>
  )
}
