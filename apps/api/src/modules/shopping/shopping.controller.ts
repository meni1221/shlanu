import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Req,
  HttpCode,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBody, ApiParam } from '@nestjs/swagger';
import { ShoppingService } from './shopping.service';
import { CheapestBasketService } from './cheapest-basket.service';
import { AuthenticatedRequest } from '../../middleware/authenticated-request';
import {
  ApiCreatedData,
  ApiData,
  ApiNotFound,
  ApiRawList,
  ApiSessionAuth,
  ApiStandardErrors,
  ApiSuccess,
  ShoppingItemDto,
} from '../../api-docs';
import { CreateShoppingItemDto, UpdateShoppingItemDto } from './dto/index';

@ApiTags('shopping')
@ApiSessionAuth()
@ApiStandardErrors()
@Controller('api/v1/shopping')
export class ShoppingController {
  constructor(private readonly shoppingService: ShoppingService, private readonly cheapestBasket: CheapestBasketService) {}

  @Get()
  @ApiOperation({
    summary: 'List the family shopping list',
    description: 'Still to buy first, then bought items; oldest first within each group.',
  })
  @ApiRawList(ShoppingItemDto)
  async getItems(@Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.shoppingService.getFamilyItems(user.familyId);
  }

  @Post()
  @ApiOperation({ summary: 'Add an item to the shopping list' })
  @ApiBody({ type: CreateShoppingItemDto })
  @ApiCreatedData(ShoppingItemDto)
  async createItem(@Body() body: CreateShoppingItemDto, @Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.shoppingService.createItem(user.familyId, user.id, body);
  }

  @Post('cheapest-basket')
  @HttpCode(200)
  @ApiOperation({ summary: 'Compare the unbought list at nearby Israeli stores from official price files' })
  async cheapestBasketCompare(@Body() body: { latitude?: number; longitude?: number }, @Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    const { latitude, longitude } = body ?? {};
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude! < 29 || latitude! > 34 || longitude! < 34 || longitude! > 36.5) {
      return { data: { available: false, reason: 'outside-israel', stores: [] } };
    }
    return this.cheapestBasket.compare(user.familyId, latitude!, longitude!);
  }

  // Declared before `:id` so "clear-bought" is never read as an item id.
  @Post('clear-bought')
  @HttpCode(200)
  @ApiOperation({ summary: 'Remove every bought item from the list' })
  @ApiSuccess('The bought items were removed.')
  async clearBought(@Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.shoppingService.clearBoughtItems(user.familyId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Rename an item, change its quantity, or mark it bought' })
  @ApiParam({ name: 'id', type: String })
  @ApiBody({ type: UpdateShoppingItemDto })
  @ApiData(ShoppingItemDto)
  @ApiNotFound('shopping item')
  async updateItem(
    @Param('id') id: string,
    @Body() body: UpdateShoppingItemDto,
    @Req() req: AuthenticatedRequest
  ) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.shoppingService.updateItem(user.familyId, id, body);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Remove an item from the shopping list' })
  @ApiParam({ name: 'id', type: String })
  @ApiSuccess('The item was removed.')
  @ApiNotFound('shopping item')
  async deleteItem(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    const user = req.user;
    if (!user) throw new UnauthorizedException('נדרשת התחברות');
    return this.shoppingService.deleteItem(user.familyId, id);
  }
}
