import 'dotenv/config';
import { JwtService } from '@nestjs/jwt';

// npm run token:expired : prints a correctly signed token that is already expired.
// Paste it into the Postman variable "expiredToken".
const secret = process.env.JWT_SECRET;
if (!secret) throw new Error('JWT_SECRET is missing in .env');
const expiredAt = Math.floor(Date.now() / 1000) - 60;
console.log(new JwtService().sign({ sub: 1, role: 'REQUESTER', exp: expiredAt }, { secret }));
