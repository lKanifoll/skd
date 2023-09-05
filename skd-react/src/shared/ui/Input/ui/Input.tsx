import { memo } from 'react';
import './Input.model.scss';
import { InputProps, Input as MuiInput, styled } from '@mui/material';

interface InputPropsType extends InputProps {

}

const InputStyled = styled(MuiInput)<InputPropsType>(({ theme }) => ({

}))

export const Input = memo((props: InputPropsType) => {


    return (
        <InputStyled { ...props } />
    )
});
