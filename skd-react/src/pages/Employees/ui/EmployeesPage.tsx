import { FC, useCallback, useMemo } from 'react'
import { Box } from '@mui/material'
import { Button, Table } from '@/shared/ui'
import { useEmployeesStore } from '../model/store/EmployeesStore'
import { employeesColumns } from '../model/lib/consts/tableColumns'
import { useEmployeesRow } from '../model/lib/hooks/useEmployeesRow'

const EmployeesPage: FC = () => {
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

  const onClickCheck = useCallback(
    (key: string) => () => {
      selected.has(key) ? removeSelected(key) : addSelected(key)
    },
    [selected, removeSelected, addSelected]
  )

  const rowContent = useEmployeesRow(selected, onClickCheck)

  return (
    <Box display="flex" flexDirection="column" sx={{ height: '100%' }}>
      <Box display="flex" m={8} gap={16}>
        <Button variant="contained" size="small">
          Add
        </Button>
        <Button
          variant="contained"
          color="error"
          size="small"
          onClick={removeEmployee}
          disabled={!selected.size}
        >
          Delete
        </Button>
        <Button variant="outlined" color="warning" size="small" disabled={!selected.size}>
          Edit
        </Button>
        <Button variant="outlined" color="inherit" size="small">
          Import
        </Button>
        <Button variant="outlined" color="secondary" size="small">
          Export
        </Button>
      </Box>
      <Table
        data={dataTable}
        columns={employeesColumns}
        rowContent={rowContent()}
        withSelect
        withOrder
      />
      <Box height={32} m={8}>
        Pagination
      </Box>
    </Box>
  )
}

export default EmployeesPage
