import { PropsWithChildren } from 'react';
import { Header as AntHeader } from 'antd/es/layout/layout'
import { classNames } from '@/shared/lib/classNames/classNames';

type AntHeader = typeof AntHeader;

type HeaderPropTypes = Partial<AntHeader> & {
    className?: string;
}

export const Header = (props: PropsWithChildren<HeaderPropTypes>) => {
    const { className, children, ...other } = props;

    return (
        <AntHeader className={ classNames('', {}, [className]) } { ...other } >
            { children }
        </AntHeader>
    )
}
