import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { STORY_CATEGORIES } from '../stories/stories.dto.js';

export class CreateEditorDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(STORY_CATEGORIES.length)
  @ArrayUnique()
  @IsIn(STORY_CATEGORIES, { each: true })
  sections!: string[];
}

export class UpdateEditorSectionsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(STORY_CATEGORIES.length)
  @ArrayUnique()
  @IsIn(STORY_CATEGORIES, { each: true })
  sections!: string[];
}

export class UpdateEditorStatusDto {
  @IsBoolean()
  isActive!: boolean;
}
