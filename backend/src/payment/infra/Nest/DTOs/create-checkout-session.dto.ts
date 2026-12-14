import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateCheckoutSessionDTO {
  @IsOptional()
  @IsIn(['web', 'mobile'], { message: 'La plataforma debe ser web o mobile' })
  platform?: 'web' | 'mobile';

  @IsOptional()
  @IsString({ message: 'La URL de retorno debe ser un texto válido' })
  @MaxLength(2048, { message: 'La URL de retorno es demasiado larga' })
  returnUrl?: string;
}
