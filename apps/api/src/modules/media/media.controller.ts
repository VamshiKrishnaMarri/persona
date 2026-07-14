import { Body, Controller, Get, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/token/current-user.decorator';
import { type AuthenticatedUser, JwtAuthGuard } from '../auth/token/jwt-auth.guard';
import { CompleteUploadDto } from './dto/complete-upload.dto';
import { CreateUploadDto } from './dto/create-upload.dto';
import { MediaService } from './media.service';

/**
 * Media surface (REST, docs/0009-api.md). All routes are guarded and user-scoped:
 * the API issues short-lived signed URLs; image bytes flow directly between the
 * client and R2, never through the API (docs/0010-security.md).
 */
@ApiTags('media')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'media', version: '1' })
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @Post('uploads')
  @ApiOperation({ summary: 'Create a pending image reference and a signed upload URL.' })
  createUpload(@CurrentUser() principal: AuthenticatedUser, @Body() dto: CreateUploadDto) {
    return this.media.createUpload(principal.userId, dto.contentType);
  }

  @Post('uploads/:id/complete')
  @ApiOperation({ summary: 'Confirm an upload completed (records optional size/dimensions).' })
  completeUpload(
    @CurrentUser() principal: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CompleteUploadDto,
  ) {
    return this.media.completeUpload(principal.userId, id, dto);
  }

  @Get(':id/download-url')
  @ApiOperation({ summary: 'Issue a short-lived signed URL to download an owned image.' })
  downloadUrl(@CurrentUser() principal: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.media.getDownloadUrl(principal.userId, id);
  }
}
