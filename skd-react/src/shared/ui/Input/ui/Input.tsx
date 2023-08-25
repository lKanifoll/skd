import { memo } from 'react';
import { Input as AntInput, InputProps } from 'antd';
import { Mods, classNames } from '@/shared/lib/classNames/classNames';
import './Input.model.scss';

interface InputPropType extends InputProps {
    className?: string;
    maxWidth?: boolean;
}

export const Input = memo((props: InputPropType) => {
    const { maxWidth, className, ...other } = props;

    const mods: Mods = {
        maxWidth: maxWidth,
    };

    return (
        <AntInput className={ classNames('', mods, [className]) } { ...other } />
    )
});
