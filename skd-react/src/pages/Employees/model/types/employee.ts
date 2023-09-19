export interface Employee {
  department: string
  uuid: string
  age: string
  second_name: string
  Mesto: string
  name: string
  position: string
  Nomer_importa: string
  Podrazdelenie: string
  city: string
  surname: string
  image_hash: string
  biometry: {} // TODO: add biometry type
  pin: string
  access_profile: string
  access_point: string
  banned: boolean
  cards: string[]
}

export type EmployeeData = Employee & { fullName: string }

export type EmployeesState = {
  employees: Map<string, Employee>
  selected: Set<string>
}

export type EmployeesActions = {
  addEmployee: (employee: Employee) => void
  removeEmployee: () => void
  addSelected: (id: string) => void
  removeSelected: (id: string) => void
}

export interface ColumnData {
  dataKey: keyof Pick<
    EmployeeData,
    | 'access_profile'
    | 'department'
    | 'uuid'
    | 'Podrazdelenie'
    | 'Nomer_importa'
    | 'position'
    | 'fullName'
  >
  label: string
  numeric?: boolean
}
