import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes, scrypt as _scrypt } from 'crypto';
import { User } from 'src/user/entities/user.entity';
import type { Repository } from 'typeorm';
import { promisify } from 'util';
import { v4 as uuid } from 'uuid';

const scrypt = promisify(_scrypt);

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService, // Ensure JwtService is imported from @nestjs/jwt
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}
  async signUp(email: string, password: string, roles: string[]) {
    const existingUser = await this.userRepository.findOne({
      where: { email },
    });
    if (existingUser) {
      throw new BadRequestException('Email in use');
    }

    const salt = randomBytes(8).toString('hex');
    const hash = (await scrypt(password, salt, 32)) as Buffer;
    const saltAndHash = `${salt}.${hash.toString('hex')}`;

    const user = this.userRepository.create({
      email,
      password: saltAndHash,
      roles,
    });
    await this.userRepository.save(user);
    console.log('User created:', user);
    const { password: _, ...result } = user; // Exclude password from the result
    return result;
  }

  async signIn(email: string, password: string) {
    const user = await this.userRepository.findOne({
      where: { email },
    });
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }
    const [salt, storedHash] = user.password.split('.');
    const hash = (await scrypt(password, salt, 32)) as Buffer;

    if (storedHash !== hash.toString('hex')) {
      throw new UnauthorizedException('Invalid credentials');
    }

    console.log('User signed in:', user);
    const payload = { username: user.email, sub: user.id, roles: user.roles };

    const accessToken = this.jwtService.sign({ ...payload, type: 'access' });
    const refreshToken = this.jwtService.sign({ ...payload, type: 'refresh' });
    user.refreshToken = refreshToken;
    await this.userRepository.save(user);
    return {
      access_token: accessToken,
      refresh_token: refreshToken,
    };
  }

  async refresh(refreshToken: string) {
    const payload = this.jwtService.verify(refreshToken);
    if (payload.type !== 'refresh') {
      throw new UnauthorizedException('Invalid token type');
    }

    const user = await this.userRepository.findOne({
      where: { id: payload.sub, refreshToken },
    });
    if (!user) {
      throw new UnauthorizedException('Invalid refresh token');
    }
    const newPayload = {
      username: user.email,
      sub: user.id,
      roles: user.roles,
    };

    const newAccessToken = this.jwtService.sign({ ...newPayload, type: 'access' });
    const newRefreshToken = this.jwtService.sign({
      ...newPayload,
      type: 'refresh',
    });

    user.refreshToken = newRefreshToken;
    await this.userRepository.save(user);
    return {
      access_token: newAccessToken,
      refresh_token: newRefreshToken,
    };
  }
}
