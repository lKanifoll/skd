import { create } from 'zustand'
import { immer } from 'zustand/middleware/immer'
import { mockEmployees } from '../mock/employeesMock'
import { EmployeesActions, EmployeesState } from '../types/employee'

export const useEmployeesStore = create(
  immer<EmployeesState & EmployeesActions>((set, get) => ({
    employees: new Map(mockEmployees.map((employee) => [employee.uuid, employee])),
    selected: new Set(),

    addEmployee: (employee) =>
      set((state) => {
        state.employees.set(employee.uuid, employee)
      }),
    removeEmployee: () =>
      get().selected.forEach((key) =>
        set((state) => {
          state.employees.delete(key)
        })
      ),
    addSelected: (id) => {
      set((state) => {
        state.selected.add(id)
      })
    },
    removeSelected: (id) => {
      set((state) => {
        console.log('here')

        state.selected.delete(id)
      })
    },
  }))
)
