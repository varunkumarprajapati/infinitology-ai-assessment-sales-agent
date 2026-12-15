export type ValidatedLocals<T> = Record<string, unknown> & {
  validatedBody: T;
};
