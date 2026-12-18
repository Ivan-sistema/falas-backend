import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { MediaModule } from '../media/media.module.js';
import { PartnersController } from './partners.controller.js';
import { SubmissionsController } from './submissions.controller.js';
import { SubmissionsService } from './submissions.service.js';

@Module({
  imports: [AuthModule, MediaModule],
  controllers: [SubmissionsController, PartnersController],
  providers: [SubmissionsService],
})
export class SubmissionsModule {}
