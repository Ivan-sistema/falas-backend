import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';
import { CreateAnalyticsEventDto } from './analytics.dto.js';

interface AnalyticsSummaryRow {
  total_events: string;
  page_views: string;
  story_views: string;
}

interface PopularStoryRow {
  slug: string;
  headline: string;
  views: string;
}

@Injectable()
export class AnalyticsService {
  constructor(private readonly database: DatabaseService) {}

  async track(dto: CreateAnalyticsEventDto): Promise<{ recorded: true }> {
    let storyId: string | null = null;
    if (dto.eventType === 'story_view') {
      if (!dto.slug || dto.path !== `/noticias/${dto.slug}`) {
        throw new BadRequestException('Uma visualização de matéria precisa de uma URL válida.');
      }

      const story = await this.database.query<{ id: string }>(
        'SELECT id FROM stories WHERE slug = $1 AND published = TRUE',
        [dto.slug],
      );
      storyId = story.rows[0]?.id ?? null;
      if (!storyId) {
        throw new NotFoundException('Matéria não encontrada.');
      }
    } else if (dto.slug) {
      throw new BadRequestException('Visualizações de página não devem incluir slug de matéria.');
    }

    await this.database.query(
      'INSERT INTO analytics_events (event_type, path, story_id) VALUES ($1, $2, $3)',
      [dto.eventType, dto.path, storyId],
    );
    return { recorded: true };
  }

  async getSummary(): Promise<{
    totalEvents: number;
    pageViews: number;
    storyViews: number;
    topStories: { slug: string; headline: string; views: number }[];
  }> {
    const [totals, popularStories] = await Promise.all([
      this.database.query<AnalyticsSummaryRow>(
        `SELECT
           count(*)::text AS total_events,
           count(*) FILTER (WHERE event_type = 'page_view')::text AS page_views,
           count(*) FILTER (WHERE event_type = 'story_view')::text AS story_views
         FROM analytics_events`,
      ),
      this.database.query<PopularStoryRow>(
        `SELECT s.slug, s.headline, count(*)::text AS views
         FROM analytics_events e
         JOIN stories s ON s.id = e.story_id
         WHERE e.event_type = 'story_view'
         GROUP BY s.id
         ORDER BY count(*) DESC, s.headline ASC
         LIMIT 5`,
      ),
    ]);

    const summary = totals.rows[0];
    return {
      totalEvents: Number(summary.total_events),
      pageViews: Number(summary.page_views),
      storyViews: Number(summary.story_views),
      topStories: popularStories.rows.map((story) => ({
        slug: story.slug,
        headline: story.headline,
        views: Number(story.views),
      })),
    };
  }
}
