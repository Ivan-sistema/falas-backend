import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  Length,
} from 'class-validator';

export const STORY_CATEGORIES = [
  'Cidade',
  'Cultura',
  'Bem-estar',
  'Negócios',
  'Mulheres',
] as const;

export class CreateStoryDto {
  @IsIn(STORY_CATEGORIES)
  category!: (typeof STORY_CATEGORIES)[number];

  @IsString()
  @Length(1, 120)
  headline!: string;

  @IsString()
  @Length(1, 1000)
  summary!: string;

  @IsString()
  @Length(1, 20000)
  body!: string;

  @IsString()
  @Length(1, 80)
  author!: string;

  @IsOptional()
  @Matches(/^(https?:\/\/\S+|\/uploads\/[a-z0-9-]+\.(?:png|jpe?g|webp))$/i)
  @Length(1, 2048)
  imageUrl?: string;

  @IsOptional()
  @IsString()
  @Length(1, 300)
  imageAlt?: string;
}

export class UpdateStoryDto extends CreateStoryDto {}

export class UpdatePublishedDto {
  @IsBoolean()
  published!: boolean;
}
