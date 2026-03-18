import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';

describe('AuthService', () => {
  let service: AuthService;

  const mockUsersService = {
    findByEmail: jest.fn(),
    findByClerkId: jest.fn(),
    create: jest.fn(),
    findOne: jest.fn(),
  };

  const mockJwtService = {
    signAsync: jest.fn(),
    verifyAsync: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: mockUsersService },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('validateClerkUser', () => {
    it('should create new user if not exists', async () => {
      const clerkUser = {
        id: 'clerk_123',
        emailAddresses: [{ emailAddress: 'test@example.com' }],
        firstName: 'Test',
        lastName: 'User',
      };

      mockUsersService.findByClerkId.mockResolvedValue(null);
      mockUsersService.create.mockResolvedValue({
        id: 'user_123',
        clerkId: clerkUser.id,
        email: 'test@example.com',
      });

      const result = await service.validateClerkUser(clerkUser);

      expect(mockUsersService.create).toHaveBeenCalledWith({
        clerkId: clerkUser.id,
        email: 'test@example.com',
        firstName: 'Test',
        lastName: 'User',
      });
      expect(result).toBeDefined();
    });

    it('should return existing user if found', async () => {
      const clerkUser = {
        id: 'clerk_123',
        emailAddresses: [{ emailAddress: 'test@example.com' }],
      };

      const existingUser = {
        id: 'user_123',
        clerkId: 'clerk_123',
        email: 'test@example.com',
      };

      mockUsersService.findByClerkId.mockResolvedValue(existingUser);

      const result = await service.validateClerkUser(clerkUser);

      expect(mockUsersService.create).not.toHaveBeenCalled();
      expect(result).toEqual(existingUser);
    });
  });
});