import { Theme } from "@mui/material";

export const LoginPageStyle = {
    loginForm: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center'
    },
    button: {
        mt: 3,
        mb: 2,
    },
    footer: (theme: Theme) => ({
        display: 'flex',
        position: 'fixed',
        bottom: 0,
        width: '100%',
        height: theme.spacing(5),
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.palette.grey[100],
    }),
}