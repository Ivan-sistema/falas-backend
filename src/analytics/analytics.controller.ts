import {
  Body,
  Controller,
  Get,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { AdminAuthGuard, AdminRoleGuard } from '../auth/admin-auth.guard.js';
import { CreateAnalyticsEventDto } from './analytics.dto.js';
import { AnalyticsService } from './analytics.service.js';

@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Post('events')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  track(@Body() dto: CreateAnalyticsEventDto) {
    return this.analytics.track(dto);
  }

  @Get('summary')
  @UseGuards(AdminAuthGuard, AdminRoleGuard)
  getSummary() {
    return this.analytics.getSummary();
  }
}
