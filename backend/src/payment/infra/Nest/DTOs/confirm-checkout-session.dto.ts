import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class ConfirmCheckoutSessionDTO {
  @IsString({ message: 'El identificador de la sesión debe ser un texto válido' })
  @IsNotEmpty({ message: 'El identificador de la sesión es obligatorio' })
  @Matches(/^cs_[A-Za-z0-9_]+$/, {
    message: 'El identificador de la sesión de pago no es válido',
  })
  sessionId!: string;
}
