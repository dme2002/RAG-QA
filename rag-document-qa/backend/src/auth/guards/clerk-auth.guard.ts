import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClerkClient, verifyToken } from '@clerk/backend';
import { UsersService } from '../../users/users.service';

@Injectable()
export class ClerkAuthGuard implements CanActivate {
  private clerkClient;
  private secretKey: string;

  constructor(
    private configService: ConfigService,
    private usersService: UsersService,
  ) {
    // Intentamos obtener la llave de ambas fuentes posibles en el .env
    this.secretKey = this.configService.get<string>('CLERK_SECRET_KEY') || 
                     this.configService.get<string>('security.clerk.secretKey') || '';

    if (!this.secretKey) {
      throw new Error('Clerk Secret Key no encontrada en la configuración del servidor');
    }
    this.clerkClient = createClerkClient({ secretKey: this.secretKey });
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('No se proporcionó un token de autenticación');
    }

    const token = authHeader.substring(7);

    try {
      // Verificación del token usando la función independiente de Clerk
      const decoded = await verifyToken(token, { secretKey: this.secretKey });
      
      if (!decoded) {
        throw new UnauthorizedException('Token de Clerk inválido');
      }

      // 🔍 TRADUCCIÓN DE ID: Buscamos si el usuario ya existe en nuestra DB de Postgres
      const localUser = await this.usersService.findByClerkId(decoded.sub);

      if (localUser) {
        // USUARIO EXISTENTE: Le pasamos el UUID de Postgres al Request
        request.user = {
          id: localUser.id, 
          clerkId: localUser.clerkId,
          email: localUser.email,
        };
      } else {
        // USUARIO NUEVO: Obtenemos sus datos de Clerk de forma segura
        const clerkUser = await this.clerkClient.users.getUser(decoded.sub);
        request.user = {
          id: null, // Sigue en null porque aún no se crea en nuestra DB
          clerkId: decoded.sub,
          email: clerkUser.emailAddresses?.[0]?.emailAddress || '',
          firstName: clerkUser.firstName || '',
          lastName: clerkUser.lastName || '',
        };
      }

      return true;
    } catch (error: any) {
      console.error('Error en ClerkAuthGuard:', error.message);
      throw new UnauthorizedException('Token inválido o expirado');
    }
  }
}