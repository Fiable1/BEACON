import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PermissionsService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const permissions = await this.prisma.permission.findMany({ orderBy: [{ group: 'asc' }, { key: 'asc' }] });
    const groups = new Map<string, { group: string; permissions: { key: string; description: string }[] }>();
    for (const permission of permissions) {
      if (!groups.has(permission.group)) groups.set(permission.group, { group: permission.group, permissions: [] });
      groups.get(permission.group)!.permissions.push({ key: permission.key, description: permission.description });
    }
    return { groups: [...groups.values()], total: permissions.length };
  }
}
