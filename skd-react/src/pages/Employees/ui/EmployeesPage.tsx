import TableCell from '@mui/material/TableCell'
import { ColumnData, EmployeeData } from '../model/types/employee'
import { Box, Checkbox } from '@mui/material'
import { theme } from '@/shared/consts/theme'
import { Button, Table } from '@/shared/ui'
import { useCallback, useMemo } from 'react'
import { useEmployeesStore } from '../model/store/EmployeeStore'

const columns: ColumnData[] = [
  {
    label: 'Full name',
    dataKey: 'fullName',
  },
  {
    label: 'Access profile',
    dataKey: 'access_profile',
  },
  {
    label: 'Position',
    dataKey: 'position',
  },
  {
    label: 'Department',
    dataKey: 'department',
  },
  {
    label: 'Import number',
    dataKey: 'Nomer_importa',
  },
]

const EmployeesPage = () => {
  const { addSelected, employees, removeEmployee, removeSelected, selected } = useEmployeesStore(
    (store) => store
  )

  const dataTable = useMemo(
    () =>
      [...employees.values()].map((employee) => ({
        ...employee,
        fullName: `${employee.name} ${employee.surname} ${employee.second_name}`,
      })),
    [employees]
  )

  const onCheckClick = useCallback(
    (key: string) => () => {
      selected.has(key) ? removeSelected(key) : addSelected(key)
    },
    [selected, removeSelected, addSelected]
  )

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
            onClick={onCheckClick(row.uuid)}
          >
            <Checkbox key={row.uuid} checked={selected.has(row.uuid)} />
          </TableCell>
          {columns.map((column) => (
            <TableCell
              key={`${column.dataKey}_${row.uuid}`}
              align={column.numeric || false ? 'right' : 'left'}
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
    [selected, onCheckClick]
  )

  return (
    <Box display="flex" flexDirection="column" sx={{ height: '100%' }}>
      <Box sx={{ display: 'flex', m: theme.spacing(1), gap: theme.spacing(2) }}>
        <Button variant="contained" size="small">
          Add
        </Button>
        <Button variant="contained" color="error" size="small" onClick={removeEmployee}>
          Delete
        </Button>
        <Button variant="outlined" color="warning" size="small">
          Edit
        </Button>
        <Button variant="outlined" color="inherit" size="small">
          Import
        </Button>
        <Button variant="outlined" color="secondary" size="small">
          Export
        </Button>
      </Box>
      <Table data={dataTable} columns={columns} rowContent={rowContent()} />
      <Box sx={{ height: theme.spacing(4), m: theme.spacing(1) }}>Pagination</Box>
    </Box>
  )
}

export default EmployeesPage
