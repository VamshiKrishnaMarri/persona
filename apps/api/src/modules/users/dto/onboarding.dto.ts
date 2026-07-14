import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, ValidateNested } from 'class-validator';
import { ConsentDto } from './consent.dto';
import { UpdateProfileDto } from './update-profile.dto';

/** Onboarding payload: initial profile plus the consents granted during setup. */
export class OnboardingDto {
  @ApiProperty({ type: UpdateProfileDto })
  @ValidateNested()
  @Type(() => UpdateProfileDto)
  profile!: UpdateProfileDto;

  @ApiProperty({ type: [ConsentDto] })
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => ConsentDto)
  consents!: ConsentDto[];
}
