import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/token/current-user.decorator';
import { type AuthenticatedUser, JwtAuthGuard } from '../auth/token/jwt-auth.guard';
import { CreateWardrobeItemDto } from './dto/create-wardrobe-item.dto';
import { LinkImageDto } from './dto/link-image.dto';
import { QueryWardrobeItemsDto } from './dto/query-wardrobe-items.dto';
import { UpdateWardrobeItemDto } from './dto/update-wardrobe-item.dto';
import {
  WardrobeItemPageResponseDto,
  WardrobeItemResponseDto,
} from './dto/wardrobe-item-response.dto';
import { WardrobeService } from './wardrobe.service';

/**
 * Wardrobe REST surface (docs/0009-api.md). All routes are guarded and
 * user-scoped. The controller only binds HTTP to {@link WardrobeService} — no
 * business logic lives here (Clean Architecture, docs/0006-backend.md).
 */
@ApiTags('wardrobe')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller({ path: 'wardrobe/items', version: '1' })
export class WardrobeController {
  constructor(private readonly wardrobe: WardrobeService) {}

  @Post()
  @ApiOperation({ summary: 'Create a wardrobe item.' })
  @ApiCreatedResponse({ type: WardrobeItemResponseDto })
  create(@CurrentUser() principal: AuthenticatedUser, @Body() dto: CreateWardrobeItemDto) {
    return this.wardrobe.create(principal.userId, dto);
  }

  @Get()
  @ApiOperation({ summary: "List the caller's wardrobe (filterable, paginated)." })
  @ApiOkResponse({ type: WardrobeItemPageResponseDto })
  list(@CurrentUser() principal: AuthenticatedUser, @Query() query: QueryWardrobeItemsDto) {
    return this.wardrobe.list(principal.userId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one wardrobe item with its linked images.' })
  @ApiOkResponse({ type: WardrobeItemResponseDto })
  getOne(@CurrentUser() principal: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.wardrobe.getById(principal.userId, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a wardrobe item (also archive/favourite via fields).' })
  @ApiOkResponse({ type: WardrobeItemResponseDto })
  update(
    @CurrentUser() principal: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateWardrobeItemDto,
  ) {
    return this.wardrobe.update(principal.userId, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Soft-delete a wardrobe item.' })
  @ApiNoContentResponse()
  remove(@CurrentUser() principal: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.wardrobe.remove(principal.userId, id);
  }

  @Post(':id/verify')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Confirm AI-suggested attributes (human verification, ADR 0011).',
    description:
      'Applies the confirmed attributes to the canonical columns and marks the ' +
      'analysis verified. This is the only way AI-derived attributes are persisted.',
  })
  @ApiOkResponse({ type: WardrobeItemResponseDto })
  verify(
    @CurrentUser() principal: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateWardrobeItemDto,
  ) {
    return this.wardrobe.verifyAnalysis(principal.userId, id, dto);
  }

  @Post(':id/images')
  @HttpCode(200)
  @ApiOperation({ summary: 'Link an uploaded image to this item.' })
  @ApiOkResponse({ type: WardrobeItemResponseDto })
  linkImage(
    @CurrentUser() principal: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LinkImageDto,
  ) {
    return this.wardrobe.linkImage(principal.userId, id, dto.imageId, dto.position);
  }

  @Delete(':id/images/:imageId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Unlink an image from this item.' })
  @ApiNoContentResponse()
  unlinkImage(
    @CurrentUser() principal: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('imageId', ParseUUIDPipe) imageId: string,
  ) {
    return this.wardrobe.unlinkImage(principal.userId, id, imageId);
  }
}
