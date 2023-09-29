import { theme } from '@/shared/consts/theme'
import { TableCell, Checkbox } from '@mui/material'
import { useCallback } from 'react'
import { EmployeeData } from '../../types/employee'
import { employeesColumns } from '../consts/tableColumns'

export const useEmployeesRow = (
  selected: Set<string>,
  onClickCheck: (key: string) => () => void
) => {
  const rowContent = useCallback(
    () => (_index: number, row: EmployeeData) => {
      return (
        <>
          <TableCell
            key={`tr_cb_${row.uuid}`}
            sx={{
              width: theme.spacing(10),
              backgroundColor:
                _index % 2 === 0 ? theme.palette.background.default : theme.palette.grey[100],
              cursor: 'pointer',
            }}
            align="center"
            onClick={onClickCheck(row.uuid)}
          >
            <Checkbox key={row.uuid} checked={selected.has(row.uuid)} />
          </TableCell>
          {employeesColumns.map((column) => (
            <TableCell
              key={`${column.dataKey}_${row.uuid}`}
              align={column?.numeric ? 'right' : 'left'}
              sx={{
                backgroundColor:
                  _index % 2 === 0 ? theme.palette.background.default : theme.palette.grey[100],
              }}
            >
              {row[column.dataKey]}
            </TableCell>
          ))}
        </>
      )
    },
    [selected, onClickCheck]
  )

  return rowContent
}
