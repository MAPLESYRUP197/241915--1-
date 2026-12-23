import * as bcrypt from 'bcryptjs';

// bcryptjs = pure JavaScript bcrypt, so no native build is needed.
const rounds = () => Number(process.env.BCRYPT_ROUNDS) || 15;
// Salt is generated automatically inside bcrypt.hash()
export const hashPassword = (plain: string) => bcrypt.hash(plain, rounds());
export const hashPasswordSync = (plain: string) => bcrypt.hashSync(plain, rounds());
export const comparePassword = (plain: string, hash: string) => bcrypt.compare(plain, hash);
