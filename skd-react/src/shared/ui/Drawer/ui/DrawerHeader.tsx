import { styled } from "@mui/material";

export const DrawerHeader = styled('div')(({ theme }) => ({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    padding: theme.spacing(1.5),
    flexGrow:1,
    maxHeight: theme.spacing(8),
    backgroundColor: theme.palette.secondary.main,
    ...theme.mixins.toolbar,
}));