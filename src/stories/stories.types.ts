export interface Story {
  id: string;
  slug: string;
  category: string;
  headline: string;
  summary: string;
  body: string;
  author: string;
  imageUrl: string;
  imageAlt: string;
  readingTime: number;
  published: boolean;
}

export interface StoryRow {
  id: string;
  slug: string;
  category: string;
  headline: string;
  summary: string;
  body: string;
  author: string;
  image_url: string;
  image_alt: string;
  reading_time: number;
  published: boolean;
}

export function toStory(row: StoryRow): Story {
  return {
    id: row.id,
    slug: row.slug,
    category: row.category,
    headline: row.headline,
    summary: row.summary,
    body: row.body,
    author: row.author,
    imageUrl: row.image_url,
    imageAlt: row.image_alt,
    readingTime: row.reading_time,
    published: row.published,
  };
}
