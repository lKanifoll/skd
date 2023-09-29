import { TableRow, TableCell, Checkbox, useTheme } from '@mui/material'
import { HeaderContentPropsType } from '../model/types/table'

export const fixedHeaderContent = (props: HeaderContentPropsType) => () => {
  const { columns, order, orderBy, setOrder, setOrderBy, withOrder, withSelect } = props
  const theme = useTheme()

  return (
    <TableRow>
      {withSelect && (
        <TableCell
          sx={{
            backgroundColor: theme.palette.grey[600],
            color: theme.palette.grey[100],
            width: theme.spacing(10),
            p: theme.spacing(0, 2),
          }}
          align="center"
          variant="head"
        >
          <Checkbox sx={{ color: theme.palette.grey[100] }} />
        </TableCell>
      )}
      {columns.map((column) => (
        <TableCell
          key={column.dataKey}
          variant="head"
          align={column?.numeric ? 'right' : 'left'}
          sx={{
            backgroundColor: theme.palette.grey[600],
            color: theme.palette.grey[100],
            p: theme.spacing(0, 2),
          }}
        >
          {column.label}
        </TableCell>
      ))}
    </TableRow>
  )
}
