import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  Headers,
  RawBody,
  UseGuards,
  Req,
} from '@nestjs/common';
import { Request } from 'express'; // Asegúrate de tener instalado @types/express
import { AuthService } from './auth.service';
import { LoginDto, RegisterDto } from './dto/login.dto';
import { Public } from './decorators/public.decorator';
import { ClerkAuthGuard } from './guards/clerk-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  /**
   * NUEVO: Endpoint para sincronizar el usuario de Clerk.
   * Esto elimina el Error 404 que ves en la consola.
   */
  @Post('sync')
  @UseGuards(ClerkAuthGuard)
  @HttpCode(HttpStatus.OK)
  async syncUser(@Req() req: Request) {
    // El Guard inyecta el usuario validado en la petición
    const user = (req as any).user;

    return this.authService.validateClerkUser({
      id: user.id,
      email_addresses: [{ email_address: user.email }],
      first_name: user.firstName || '',
      last_name: user.lastName || '',
    });
  }

  @Public()
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() registerDto: RegisterDto) {
    return this.authService.register(registerDto);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto);
  }

  @Public()
  @Post('webhook/clerk')
  @HttpCode(HttpStatus.OK)
  async clerkWebhook(
    @Headers('svix-id') svixId: string,
    @Headers('svix-timestamp') svixTimestamp: string,
    @Headers('svix-signature') svixSignature: string,
    @RawBody() rawBody: any,
  ) {
    const payload = JSON.parse(rawBody);
    
    if (payload.type === 'user.created' || payload.type === 'user.updated') {
      await this.authService.validateClerkUser(payload.data);
    }

    return { success: true };
  }
}