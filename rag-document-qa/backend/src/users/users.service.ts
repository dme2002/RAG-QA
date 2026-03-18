import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User, UserRole } from './entities/user.entity';

interface CreateUserInput {
  clerkId?: string;
  email: string;
  firstName?: string;
  lastName?: string;
  role?: UserRole;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
  ) {}

  async create(input: CreateUserInput): Promise<User> {
    const existingUser = await this.findByEmail(input.email);
    
    if (existingUser) {
      throw new ConflictException('User with this email already exists');
    }

    const user = this.userRepository.create({
      ...input,
      role: input.role || UserRole.USER,
    });

    try {
      // Intentamos guardar al usuario
      return await this.userRepository.save(user);
    } catch (error: any) {
      // 23505 es el código de Postgres para violación de restricción única (Unique Constraint)
      // Esto atrapa la segunda petición simultánea generada por el StrictMode de React
      if (error.code === '23505') {
        const raceConditionUser = await this.findByEmail(input.email);
        if (raceConditionUser) {
          return raceConditionUser;
        }
      }
      // Si es otro tipo de error, lo dejamos pasar
      throw error;
    }
  }

  async findAll(): Promise<User[]> {
    return this.userRepository.find({
      relations: ['documents'],
    });
  }

  async findOne(id: string): Promise<User> {
    const user = await this.userRepository.findOne({
      where: { id },
      relations: ['documents'],
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: { email },
    });
  }

  async findByClerkId(clerkId: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: { clerkId },
    });
  }

  async update(id: string, updateData: Partial<User>): Promise<User> {
    const user = await this.findOne(id);
    
    Object.assign(user, updateData);
    
    return this.userRepository.save(user);
  }

  async remove(id: string): Promise<void> {
    const user = await this.findOne(id);
    
    await this.userRepository.remove(user);
  }

  async updateLastLogin(id: string): Promise<void> {
    await this.userRepository.update(id, {
      metadata: () => `metadata || '{"lastLogin": "${new Date().toISOString()}"}'`,
    });
  }
}