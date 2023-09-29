import {
  getRouteEmployees,
  getRouteIdentifiers,
  getRouteLogs,
  getRouteVisitors,
} from '@/shared/consts/routes'
import PeopleIcon from '@mui/icons-material/People'
import GroupsIcon from '@mui/icons-material/Groups'
import BadgeIcon from '@mui/icons-material/Badge'
import LibraryBooksIcon from '@mui/icons-material/LibraryBooks'
import { SidebarItem } from '../types/sidebarItem'

export const getSidebarItems = (): SidebarItem[] => {
  const sbItems: SidebarItem[] = [
    {
      route: getRouteEmployees(),
      Icon: GroupsIcon,
      name: 'Employees',
    },
    {
      route: getRouteVisitors(),
      Icon: PeopleIcon,
      name: 'Visitors',
    },
    {
      route: getRouteIdentifiers(),
      Icon: BadgeIcon,
      name: 'Identifiers',
    },
    {
      route: getRouteLogs(),
      Icon: LibraryBooksIcon,
      name: 'Logs',
    },
  ]

  return sbItems
}
