type Calls<T> = { [K in keyof T]: T[K] extends (...args: infer A) => void ? [name: K, ...args: A] : never }[keyof T];
export type Mailbox<T> = { send: (...call: Calls<T>) => void; open: (to: T) => void; close: () => void };
export declare function createMailbox<T>(): Mailbox<T>;
