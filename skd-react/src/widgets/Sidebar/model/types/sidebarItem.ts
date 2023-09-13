import { SvgIconTypeMap } from "@mui/material";
import { OverridableComponent } from "@mui/material/OverridableComponent";

export type SidebarItem = {
  name: string;
  route: string;
  Icon: OverridableComponent<SvgIconTypeMap> & { muiName: string };
}