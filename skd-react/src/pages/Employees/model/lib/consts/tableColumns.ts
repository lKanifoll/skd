import { ColumnData } from '../../types/employee'

export const employeesColumns: ColumnData[] = [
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
    numeric: true,
  },
]
