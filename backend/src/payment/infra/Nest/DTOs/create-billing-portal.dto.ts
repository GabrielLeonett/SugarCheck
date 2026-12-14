import { IsIn, IsOptional } from 'class-validator';

export class CreateBillingPortalDTO {
  @IsOptional()
  @IsIn(['web', 'mobile'], { message: 'La plataforma debe ser web o mobile' })
  platform?: 'web' | 'mobile';
}
