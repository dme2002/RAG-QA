import { Module, Global } from '@nestjs/common'; // <-- 1. Importa Global
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt'; 
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { User } from './entities/user.entity';

@Global() // <-- 2. AÑADE ESTO (Hace que el servicio esté disponible en toda la app)
@Module({
  imports: [
    TypeOrmModule.forFeature([User]),
    JwtModule, 
  ],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService], // <-- Mantenemos el export
})
export class UsersModule {}