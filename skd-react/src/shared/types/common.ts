/* eslint-disable @typescript-eslint/no-explicit-any */

export type FormErrorType<T = any> = {
    values: T;
    errorFields: {
        name: (string|number)[];
        errors: string[];
    }[];
    outOfDate: boolean;
} 