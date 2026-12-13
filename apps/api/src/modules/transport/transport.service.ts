import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AssignTransportStudentDto, CreateTransportRouteDto, CreateTransportVehicleDto, UpdateTransportRouteDto, UpdateTransportVehicleDto } from './transport.dto';

@Injectable()
export class TransportService {
  constructor(private readonly prisma: PrismaService) {}

  listRoutes(schoolId: string, includeInactive = false) {
    return this.prisma.transportRoute.findMany({ where: { schoolId, ...(includeInactive ? {} : { isActive: true }) }, include: { _count: { select: { vehicles: true } } }, orderBy: { name: 'asc' }, take: 200 });
  }

  async createRoute(schoolId: string, dto: CreateTransportRouteDto) {
    const name = dto.name.trim();
    if (!name) throw new BadRequestException('Route name is required');
    try { return await this.prisma.transportRoute.create({ data: { schoolId, name, description: dto.description?.trim() || null, baseMonthlyFee: dto.baseMonthlyFee } }); }
    catch (error: any) { if (error?.code === 'P2002') throw new ConflictException('Route name already exists in this school'); throw error; }
  }

  async updateRoute(schoolId: string, id: string, dto: UpdateTransportRouteDto) {
    const before = await this.prisma.transportRoute.findFirst({ where: { id, schoolId }, select: { id: true } });
    if (!before) throw new NotFoundException('Route not found in this school');
    try { return await this.prisma.transportRoute.update({ where: { id }, data: { name: dto.name?.trim(), description: dto.description === undefined ? undefined : dto.description.trim() || null, baseMonthlyFee: dto.baseMonthlyFee } }); }
    catch (error: any) { if (error?.code === 'P2002') throw new ConflictException('Route name already exists in this school'); throw error; }
  }

  async deactivateRoute(schoolId: string, id: string) {
    const activeVehicles = await this.prisma.transportVehicle.count({ where: { schoolId, routeId: id, isActive: true } });
    if (activeVehicles) throw new ConflictException('Deactivate or move the route vehicles before deactivating this route');
    const result = await this.prisma.transportRoute.updateMany({ where: { id, schoolId, isActive: true }, data: { isActive: false } });
    if (!result.count) throw new NotFoundException('Active route not found in this school');
    return this.prisma.transportRoute.findFirst({ where: { id, schoolId } });
  }

  listVehicles(schoolId: string, includeInactive = false) {
    return this.prisma.transportVehicle.findMany({ where: { schoolId, ...(includeInactive ? {} : { isActive: true }) }, include: { route: { select: { id: true, name: true } }, _count: { select: { assignments: { where: { isActive: true } } } } }, orderBy: { vehicleNo: 'asc' }, take: 200 });
  }

  async createVehicle(schoolId: string, dto: CreateTransportVehicleDto) {
    const route = await this.prisma.transportRoute.findFirst({ where: { id: dto.routeId, schoolId, isActive: true }, select: { id: true } });
    if (!route) throw new NotFoundException('Active route not found in this school');
    try {
      return await this.prisma.transportVehicle.create({ data: { schoolId, routeId: route.id, vehicleNo: dto.vehicleNo.trim(), registrationNo: dto.registrationNo.trim().toUpperCase(), capacity: dto.capacity, driverName: dto.driverName.trim(), driverPhone: dto.driverPhone?.trim() || null }, include: { route: { select: { name: true } } } });
    } catch (error: any) { if (error?.code === 'P2002') throw new ConflictException('Vehicle number or registration already exists in this school'); throw error; }
  }

  async updateVehicle(schoolId: string, id: string, dto: UpdateTransportVehicleDto) {
    const before = await this.prisma.transportVehicle.findFirst({ where: { id, schoolId }, select: { id: true, capacity: true } });
    if (!before) throw new NotFoundException('Vehicle not found in this school');
    if (dto.routeId) { const route = await this.prisma.transportRoute.findFirst({ where: { id: dto.routeId, schoolId, isActive: true }, select: { id: true } }); if (!route) throw new NotFoundException('Active route not found in this school'); }
    if (dto.capacity !== undefined) { const occupied = await this.prisma.transportAssignment.count({ where: { schoolId, vehicleId: id, isActive: true } }); if (dto.capacity < occupied) throw new ConflictException('Capacity cannot be lower than current active assignments'); }
    try { return await this.prisma.transportVehicle.update({ where: { id }, data: { routeId: dto.routeId, vehicleNo: dto.vehicleNo?.trim(), registrationNo: dto.registrationNo?.trim().toUpperCase(), capacity: dto.capacity, driverName: dto.driverName?.trim(), driverPhone: dto.driverPhone === undefined ? undefined : dto.driverPhone.trim() || null }, include: { route: { select: { name: true } }, _count: { select: { assignments: { where: { isActive: true } } } } } }); }
    catch (error: any) { if (error?.code === 'P2002') throw new ConflictException('Vehicle number or registration already exists in this school'); throw error; }
  }

  async deactivateVehicle(schoolId: string, id: string) {
    const activeAssignments = await this.prisma.transportAssignment.count({ where: { schoolId, vehicleId: id, isActive: true } });
    if (activeAssignments) throw new ConflictException('Move or deactivate assigned students before deactivating this vehicle');
    const result = await this.prisma.transportVehicle.updateMany({ where: { id, schoolId, isActive: true }, data: { isActive: false } });
    if (!result.count) throw new NotFoundException('Active vehicle not found in this school');
    return this.prisma.transportVehicle.findFirst({ where: { id, schoolId }, include: { route: { select: { name: true } } } });
  }

  listAssignments(schoolId: string, includeInactive = false) {
    return this.prisma.transportAssignment.findMany({ where: { schoolId, ...(includeInactive ? {} : { isActive: true }) }, include: { student: { select: { id: true, admissionNo: true, firstName: true, lastName: true } }, vehicle: { select: { id: true, vehicleNo: true, registrationNo: true, driverName: true, route: { select: { name: true } } } } }, orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }], take: 500 });
  }

  async assignStudent(schoolId: string, dto: AssignTransportStudentDto) {
    const startDate = dto.startDate ? new Date(dto.startDate) : new Date();
    if (!Number.isFinite(startDate.getTime())) throw new BadRequestException('Invalid transport start date');
    try {
      return await this.prisma.$transaction(async tx => {
        const [student, vehicle, existing] = await Promise.all([
          tx.student.findFirst({ where: { id: dto.studentId, schoolId, isActive: true }, select: { id: true } }),
          tx.transportVehicle.findFirst({ where: { id: dto.vehicleId, schoolId, isActive: true, route: { isActive: true } }, select: { id: true, capacity: true } }),
          tx.transportAssignment.findUnique({ where: { studentId: dto.studentId }, select: { id: true, schoolId: true, vehicleId: true, isActive: true } }),
        ]);
        if (!student) throw new NotFoundException('Active student not found in this school');
        if (!vehicle) throw new NotFoundException('Active transport vehicle not found in this school');
        if (existing && existing.schoolId !== schoolId) throw new ConflictException('Student already has a transport assignment in another school');
        const occupied = await tx.transportAssignment.count({ where: { schoolId, vehicleId: vehicle.id, isActive: true, ...(existing ? { id: { not: existing.id } } : {}) } });
        if (occupied >= vehicle.capacity) throw new ConflictException('Vehicle capacity has been reached');
        return tx.transportAssignment.upsert({
          where: { studentId: student.id },
          create: { schoolId, studentId: student.id, vehicleId: vehicle.id, pickupPoint: dto.pickupPoint.trim(), monthlyFee: dto.monthlyFee, startDate },
          update: { schoolId, vehicleId: vehicle.id, pickupPoint: dto.pickupPoint.trim(), monthlyFee: dto.monthlyFee, startDate, endDate: null, isActive: true },
          include: { student: { select: { admissionNo: true, firstName: true, lastName: true } }, vehicle: { select: { vehicleNo: true, route: { select: { name: true } } } } },
        });
      }, { isolationLevel: 'Serializable' });
    } catch (error: any) {
      if (error?.code === 'P2034') throw new ConflictException('Transport capacity changed concurrently; please retry');
      throw error;
    }
  }

  async deactivateAssignment(schoolId: string, id: string) {
    const result = await this.prisma.transportAssignment.updateMany({ where: { id, schoolId, isActive: true }, data: { isActive: false, endDate: new Date() } });
    if (!result.count) throw new NotFoundException('Active transport assignment not found in this school');
    return this.prisma.transportAssignment.findFirst({ where: { id, schoolId } });
  }
}
