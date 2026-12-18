import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  Equals,
  IsIn,
  IsOptional,
  IsString,
  Length,
  MaxLength,
  ValidateIf,
} from 'class-validator';

export class CreateStorySubmissionDto {
  @IsString()
  @Length(1, 100)
  name!: string;

  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsOptional()
  @IsString()
  @Length(8, 30)
  whatsapp?: string;

  @IsString()
  @Length(10, 5000)
  description!: string;

  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  @Equals(true)
  consent!: boolean;
}

export class CreateSponsorshipInquiryDto {
  @IsString()
  @Length(1, 100)
  contactName!: string;

  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @Length(8, 30)
  whatsapp!: string;

  @IsIn(['individual', 'company'])
  personType!: 'individual' | 'company';

  @ValidateIf(
    (inquiry: CreateSponsorshipInquiryDto) => inquiry.personType === 'company',
  )
  @IsString()
  @Length(1, 160)
  companyName?: string;

  @ValidateIf(
    (inquiry: CreateSponsorshipInquiryDto) => inquiry.personType === 'company',
  )
  @IsString()
  @Length(10, 3000)
  companyDescription?: string;

  @IsString()
  @Length(1, 160)
  subject!: string;

  @IsString()
  @Length(10, 5000)
  description!: string;

  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  @Equals(true)
  consent!: boolean;
}

export class UpdateSponsorshipActiveDto {
  @IsBoolean()
  isActive!: boolean;
}
