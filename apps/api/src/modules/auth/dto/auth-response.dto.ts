import { ApiProperty } from '@nestjs/swagger';

/** OpenAPI schema for the credentials returned by register/login/refresh. */
export class AuthResponseDto {
  @ApiProperty({ format: 'uuid' })
  userId!: string;

  @ApiProperty({ description: 'Short-lived JWT access token (send as `Authorization: Bearer`).' })
  accessToken!: string;

  @ApiProperty({
    description: 'Opaque refresh token. Store securely; rotated (single-use) on refresh.',
  })
  refreshToken!: string;

  @ApiProperty({ enum: ['Bearer'] })
  tokenType!: string;

  @ApiProperty({ example: '15m', description: 'Access-token lifetime.' })
  accessTokenTtl!: string;
}
