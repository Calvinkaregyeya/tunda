import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

// Every route needs a signed-in caller unless it's marked @Public(). Use it
// deliberately and rarely: today only health, register and login.
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
