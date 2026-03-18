import {
  Injectable,
  UnauthorizedException,
  ConflictException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { UsersService } from '../users/users.service';
import { LoginDto, RegisterDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {}

  async register(registerDto: RegisterDto) {
    const existingUser = await this.usersService.findByEmail(registerDto.email);
    
    if (existingUser) {
      throw new ConflictException('User already exists');
    }

    const user = await this.usersService.create({
      email: registerDto.email,
      firstName: registerDto.firstName,
      lastName: registerDto.lastName,
    });

    const tokens = await this.generateTokens(user);

    return {
      user,
      ...tokens,
    };
  }

  async login(loginDto: LoginDto) {
    const user = await this.usersService.findByEmail(loginDto.email);
    
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // In a real scenario, verify password hash here
    // const isPasswordValid = await bcrypt.compare(loginDto.password, user.password);

    const tokens = await this.generateTokens(user);

    return {
      user,
      ...tokens,
    };
  }

  async validateClerkUser(clerkUser: any) {
  // 1. Buscamos si ya existe para evitar el ConflictException
  let user = await this.usersService.findByClerkId(clerkUser.id);

  const email = clerkUser.emailAddresses?.[0]?.emailAddress || clerkUser.email_addresses?.[0]?.email_address || clerkUser.email || '';
  const firstName = clerkUser.firstName || clerkUser.first_name || '';
  const lastName = clerkUser.lastName || clerkUser.last_name || '';

  if (!user) {
    // 2. Solo si no existe, lo creamos
    user = await this.usersService.create({
      clerkId: clerkUser.id,
      email,
      firstName,
      lastName,
    });
  } else {
    // 3. (Opcional) Si ya existe, puedes actualizar sus datos si han cambiado
    user = await this.usersService.update(user.id, {
      firstName,
      lastName,
    });
  }

  return user;
}

  private async generateTokens(user: any) {
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = await this.jwtService.signAsync(payload);
    const refreshToken = await this.jwtService.signAsync(payload, {
      secret: this.configService.get<string>('security.jwt.secret'),
      expiresIn: this.configService.get<string>('security.jwt.refreshExpiresIn'),
    });

    return {
      accessToken,
      refreshToken,
    };
  }

  async refreshTokens(refreshToken: string) {
    try {
      const payload = await this.jwtService.verifyAsync(refreshToken, {
        secret: this.configService.get<string>('security.jwt.secret'),
      });

      const user = await this.usersService.findOne(payload.sub);
      
      if (!user) {
        throw new UnauthorizedException('User not found');
      }

      return this.generateTokens(user);
    } catch (error) {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }
}