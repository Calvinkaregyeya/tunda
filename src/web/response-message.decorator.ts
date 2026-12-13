import { SetMetadata } from '@nestjs/common';

export const RESPONSE_MESSAGE = 'responseMessage';

// The `message` SuccessResponseInterceptor puts in a successful response.
// Without it the message is "Operation successful".
export const ResponseMessage = (message: string) => SetMetadata(RESPONSE_MESSAGE, message);
