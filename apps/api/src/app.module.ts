import { AppointmentsModule } from './appointments/appointments.module.js';
import { NotificationsModule } from './appointments/notifications/notifications.module.js';
import { DoctorModule } from './doctor/doctor.module.js';
import { ArticleModule } from './article/article.module.js';
import { UploadModule } from './common/upload/upload.module.js';
import { RbacModule } from './rbac/rbac.module.js';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { AuthModule } from './auth/auth.module.js';
import { SystemConfigModule } from './admin/system-config/system-config.module.js';
import { SystemConfigAdminModule } from './admin/system-config/system-config-admin.module.js';
import { SpecialtyModule } from './admin/specialties/specialty.module.js';
import { ServiceGroupModule } from './admin/service-groups/service-group.module.js';
import { StaffAccountModule } from './admin/staff-accounts/staff-account.module.js';
import { ServiceModule } from './admin/services/service.module.js';
import { AccountModule } from './admin/accounts/account.module.js';
import { ClinicInfoModule } from './admin/clinic-info/clinic-info.module.js';
import { AccountBranchModule } from './admin/account-branch/account-branch.module.js';
import { AccountLockModule } from './admin/account-lock/account-lock.module.js';
import { BranchModule } from './admin/branches/branch.module.js';
import { StaffActivationPublicModule } from './admin/staff-activation/staff-activation-public.module.js';
import { AccountResendModule } from './admin/account-resend/account-resend.module.js';
import { validateEnv } from './config/env.validation.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthController } from './health/health.controller.js';
import { MailModule } from './mail/mail.module.js';
import { SearchModule } from './search/search.module.js';
import { PatientModule } from './patient/patient.module.js';
import { AccountNoShowModule } from './admin/account-no-show/account-no-show.module.js';
import { PaymentModule } from './payment/payment.module.js';
import { WalletModule } from './wallet/wallet.module.js';
import { DoctorProfileModule } from './admin/doctors/doctor-profile.module.js';
import { BranchChangeRequestModule } from './admin/branch-change-requests/branch-change-request.module.js';
import { NotificationCenterModule } from './notification/center/notification-center.module.js';
import { ReminderModule } from './notification/reminders/reminder.module.js';
import { ChatModule } from './chat/chat.module.js';
import { ChatbotModule } from './chatbot/chatbot.module.js';
import { DashboardModule } from './dashboard/dashboard.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    ScheduleModule.forRoot(),
    DatabaseModule,
    SystemConfigModule,
    SystemConfigAdminModule,
    SpecialtyModule,
    ServiceGroupModule,
    StaffAccountModule,
    ServiceModule,
    AccountModule,
    ClinicInfoModule,
    AccountBranchModule,
    AccountLockModule,
    BranchModule,
    DoctorProfileModule,
    BranchChangeRequestModule,
    StaffActivationPublicModule,
    AccountResendModule,
    SearchModule,
    ArticleModule,
    PatientModule,
    AccountNoShowModule,
    DoctorModule,
    AppointmentsModule,
    PaymentModule,
    WalletModule,
    NotificationsModule,
    NotificationCenterModule,
    ReminderModule,
    ChatModule,
    ChatbotModule,
    DashboardModule,
    AuthModule,
    RbacModule,
    // Task P4: chưa có nơi nào dùng MailService (A2/A5/A11 và admin sẽ import MailModule); đưa vào đây để cấu hình SMTP sai
    // (staging/production thiếu biến) làm API dừng ngay lúc khởi động.
    MailModule,
    UploadModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
