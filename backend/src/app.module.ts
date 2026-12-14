import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { UserModule } from './user/infra/Nest/user.module';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/infra/auth.module';
import { PreferenceModule } from './preference/infra/Nest/preference.module';
import { ContactEmergenceModule } from './contact_emergence/infra/Nest/contact-emergence.module';
import { NotificationModule } from './notification/infra/Nest/notification.module';
import { ImcModule } from './IMC/infra/Nest/imc.module';
import { GlucoseModule } from './glucose/infra/Nest/glucose.module';
import { InsulinaModule } from './insulina/infra/Nest/insulina.module';
import { OraculoModule } from './oraculo/infra/Nest/oraculo.module';
import { SyncModule } from './sync/infra/Nest/sync.module';
import { I18nModule } from './shared/infrastructure/i18n/i18n.module';
import { GlobalExceptionFilter } from './shared/infrastructure/exception-filter';
import { TranslationService } from './shared/infrastructure/i18n/translation.service';
import { CaminoModule } from './camino/infra/camino.module';
import { ExportModule } from './export/infra/Nest/export.module';
import { PaymentModule } from './payment/infra/Nest/payment.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // Los archivos .local permiten credenciales locales sin tocar los .env
      // versionados. El primero que define una variable tiene prioridad.
      envFilePath: [
        `.env.${process.env.NODE_ENV || 'production'}.local`,
        `.env.${process.env.NODE_ENV || 'production'}`,
        '.env.local',
        '.env',
      ],
    }),
    I18nModule,
    UserModule,
    AuthModule,
    PreferenceModule,
    ContactEmergenceModule,
    NotificationModule,
    ImcModule,
    GlucoseModule,
    InsulinaModule,
    OraculoModule,
    SyncModule,
    CaminoModule,
    ExportModule,
    PaymentModule,
  ],
  providers: [
    {
      provide: APP_FILTER,
      useFactory: (translationService: TranslationService) => {
        return new GlobalExceptionFilter(translationService);
      },
      inject: [TranslationService],
    },
  ],
})
export class AppModule {}
