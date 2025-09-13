import { Controller, Get, UseGuards } from '@nestjs/common';
import { CurrentUser } from 'src/auth/decoretors/current-user.decorator';
import { Roles } from 'src/auth/decoretors/roles.decorator';
import type { CurrentUserDto } from 'src/auth/dto/current-user.dto';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard';

@Controller('feature')
export class FeatureController {
  @Get('public')
  getPublicFeature() {
    return { message: 'This is a public feature' };
  }

  @Get('private')
  @UseGuards(JwtAuthGuard)
  getPrivateFeature(@CurrentUser() user: CurrentUserDto) {
    return `This is a private feature accessible to user: ${user.username}`;
  }

  @Get('admin')
  @Roles('admin')
  @UseGuards(JwtAuthGuard)
  getAdminFeature(@CurrentUser() user: CurrentUserDto) {
    return `This is an admin feature accessible to user: ${user.username}`;
  }
}
