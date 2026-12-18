import { IsIn, IsOptional, IsString, Matches } from 'class-validator';

export const ANALYTICS_EVENT_TYPES = ['page_view', 'story_view'] as const;

export class CreateAnalyticsEventDto {
  @IsIn(ANALYTICS_EVENT_TYPES)
  eventType!: (typeof ANALYTICS_EVENT_TYPES)[number];

  @IsString()
  @Matches(/^\/[a-zA-Z0-9/_-]{0,254}$/)
  path!: string;

  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  slug?: string;
}
