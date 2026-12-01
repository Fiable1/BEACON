import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import argon2 from 'argon2';

@Injectable()
export class PasswordService {
  private readonly options: argon2.Options;

  constructor(config: ConfigService) {
    this.options = {
      type: argon2.argon2id,
      memoryCost: config.get<number>('ARGON2_MEMORY_COST') ?? 19456,
      timeCost: config.get<number>('ARGON2_TIME_COST') ?? 2,
      parallelism: config.get<number>('ARGON2_PARALLELISM') ?? 1,
    };
  }

  hash(password: string): Promise<string> {
    return argon2.hash(password, this.options);
  }

  async verify(hash: string, password: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, password);
    } catch {
      return false;
    }
  }
}
