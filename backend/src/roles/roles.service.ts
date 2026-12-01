import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRoleDto, UpdateRoleDto } from '../users/dto/users.dto';

@Injectable()
export class RolesService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const roles = await this.prisma.role.findMany({
      orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
      include: {
        permissions: { include: { permission: true } },
        _count: { select: { users: true } },
      },
    });
    return roles.map((role) => ({
      id: role.id,
      name: role.name,
      description: role.description,
      isSystem: role.isSystem,
      userCount: role._count.users,
      permissions: role.permissions
        .map((entry) => entry.permission)
        .sort((a, b) => a.key.localeCompare(b.key)),
      createdAt: role.createdAt,
      updatedAt: role.updatedAt,
    }));
  }

  async get(id: string) {
    const role = await this.prisma.role.findUnique({
      where: { id },
      include: { permissions: { include: { permission: true } }, _count: { select: { users: true } } },
    });
    if (!role) throw new NotFoundException('Role not found.');
    return role;
  }

  async create(dto: CreateRoleDto) {
    const name = dto.name.trim();
    const existing = await this.prisma.role.findFirst({ where: { name: { equals: name, mode: 'insensitive' } } });
    if (existing) throw new ConflictException('A role with that name already exists.');
    const permissions = await this.resolvePermissions(dto.permissions);

    return this.prisma.role.create({
      data: {
        name,
        description: dto.description?.trim(),
        permissions: { create: permissions.map((permission) => ({ permissionId: permission.id })) },
      },
      include: { permissions: { include: { permission: true } } },
    });
  }

  async update(id: string, dto: UpdateRoleDto) {
    const role = await this.prisma.role.findUnique({ where: { id }, include: { permissions: true } });
    if (!role) throw new NotFoundException('Role not found.');
    if (role.isSystem && dto.name && dto.name.trim().toUpperCase() !== role.name.toUpperCase()) {
      throw new BadRequestException('System role names cannot be changed.');
    }
    if (role.name === 'SUPER_ADMIN' && dto.permissions) {
      throw new BadRequestException('The SUPER_ADMIN role always holds every permission and cannot be edited.');
    }
    if (dto.name) {
      const duplicate = await this.prisma.role.findFirst({
        where: { name: { equals: dto.name.trim(), mode: 'insensitive' }, NOT: { id } },
      });
      if (duplicate) throw new ConflictException('A role with that name already exists.');
    }

    const permissions = dto.permissions ? await this.resolvePermissions(dto.permissions) : null;

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.role.update({
        where: { id },
        data: {
          name: dto.name?.trim(),
          description: dto.description === undefined ? undefined : dto.description.trim(),
        },
      });
      if (permissions) {
        await tx.rolePermission.deleteMany({ where: { roleId: id } });
        if (permissions.length) {
          await tx.rolePermission.createMany({
            data: permissions.map((permission) => ({ roleId: id, permissionId: permission.id })),
            skipDuplicates: true,
          });
        }
      }
      return tx.role.findUnique({
        where: { id: updated.id },
        include: { permissions: { include: { permission: true } }, _count: { select: { users: true } } },
      });
    });
  }

  async remove(id: string) {
    const role = await this.prisma.role.findUnique({ where: { id }, include: { _count: { select: { users: true } } } });
    if (!role) throw new NotFoundException('Role not found.');
    if (role.isSystem) throw new BadRequestException('System roles cannot be deleted.');
    if (role._count.users > 0) throw new BadRequestException('Move users to another role before deleting this role.');
    await this.prisma.role.delete({ where: { id } });
    return { message: 'Role deleted.' };
  }

  private async resolvePermissions(keys: string[]) {
    const uniqueKeys = [...new Set(keys.map((key) => key.trim()).filter(Boolean))];
    if (!uniqueKeys.length) return [];
    const permissions = await this.prisma.permission.findMany({ where: { key: { in: uniqueKeys } } });
    if (permissions.length !== uniqueKeys.length) {
      const found = new Set(permissions.map((permission) => permission.key));
      const missing = uniqueKeys.filter((key) => !found.has(key));
      throw new BadRequestException(`Unknown permission keys: ${missing.join(', ')}`);
    }
    return permissions;
  }
}
