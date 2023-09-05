import { styled } from "@mui/material";
import MuiDrawer, { DrawerProps } from '@mui/material/Drawer';
import { mixins } from "./Drawer.style";

interface DrawerPropsType extends DrawerProps {
    isOpen?: boolean;
}

const StyledDrawer = styled(MuiDrawer, { shouldForwardProp: (prop) => prop !== 'isOpen' })<DrawerPropsType>(
    ({ theme, isOpen }) => ({
    width: 240,
    flexShrink: 0,
    whiteSpace: 'nowrap',
    boxSizing: 'border-box',
    ...(isOpen && {
        ...mixins.openedMixin(theme),
        '& .MuiDrawer-paper': mixins.openedMixin(theme),
    }),
    ...(!isOpen && {
        ...mixins.closedMixin(theme),
        '& .MuiDrawer-paper': mixins.closedMixin(theme),
    }),
    backgroundColor: theme.palette.secondary.light,
    })
)


export const Drawer = (props: DrawerPropsType) => {
    return (
        <StyledDrawer { ...props } />
    )
};