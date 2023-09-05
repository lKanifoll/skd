import { memo } from 'react';
import { Button as MuiButton, ButtonProps, styled } from '@mui/material';
interface ButtonPropsType extends ButtonProps {
}

const ButtonStyled = styled(MuiButton)<ButtonPropsType>(({ theme }) => ({

}))

export const Button = memo((props: ButtonPropsType) => {


    return (
        <ButtonStyled { ...props } />
    )
});
