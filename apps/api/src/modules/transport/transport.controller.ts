import { Body, Controller, Delete, ForbiddenException, Get, Param, ParseUUIDPipe, Post, Query, Patch, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AssignTransportStudentDto, CreateTransportRouteDto, CreateTransportVehicleDto, UpdateTransportRouteDto, UpdateTransportVehicleDto } from './transport.dto';
import { TransportService } from './transport.service';

@Controller('transport')
@UseGuards(JwtAuthGuard)
export class TransportController {
  constructor(private readonly transport: TransportService) {}
  private assertSchool(user: { schoolId?: string; role: string }): asserts user is { schoolId: string; role: string } {
    if (!user.schoolId?.trim()) throw new ForbiddenException('A school-scoped account is required');
    if (!['school_admin', 'super_admin'].includes(user.role)) throw new ForbiddenException('Only school administrators can manage transport');
  }
  @Get('routes') routes(@CurrentUser() user: { schoolId?: string; role: string }, @Query('includeInactive') includeInactive?: string) { this.assertSchool(user); return this.transport.listRoutes(user.schoolId, includeInactive === 'true'); }
  @Post('routes') createRoute(@CurrentUser() user: { schoolId?: string; role: string }, @Body() dto: CreateTransportRouteDto) { this.assertSchool(user); return this.transport.createRoute(user.schoolId, dto); }
  @Patch('routes/:id') updateRoute(@CurrentUser() user: { schoolId?: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdateTransportRouteDto) { this.assertSchool(user); return this.transport.updateRoute(user.schoolId, id, dto); }
  @Delete('routes/:id') deactivateRoute(@CurrentUser() user: { schoolId?: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string) { this.assertSchool(user); return this.transport.deactivateRoute(user.schoolId, id); }
  @Get('vehicles') vehicles(@CurrentUser() user: { schoolId?: string; role: string }, @Query('includeInactive') includeInactive?: string) { this.assertSchool(user); return this.transport.listVehicles(user.schoolId, includeInactive === 'true'); }
  @Post('vehicles') createVehicle(@CurrentUser() user: { schoolId?: string; role: string }, @Body() dto: CreateTransportVehicleDto) { this.assertSchool(user); return this.transport.createVehicle(user.schoolId, dto); }
  @Patch('vehicles/:id') updateVehicle(@CurrentUser() user: { schoolId?: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdateTransportVehicleDto) { this.assertSchool(user); return this.transport.updateVehicle(user.schoolId, id, dto); }
  @Delete('vehicles/:id') deactivateVehicle(@CurrentUser() user: { schoolId?: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string) { this.assertSchool(user); return this.transport.deactivateVehicle(user.schoolId, id); }
  @Get('assignments') assignments(@CurrentUser() user: { schoolId?: string; role: string }, @Query('includeInactive') includeInactive?: string) { this.assertSchool(user); return this.transport.listAssignments(user.schoolId, includeInactive === 'true'); }
  @Post('assignments') assignStudent(@CurrentUser() user: { schoolId?: string; role: string }, @Body() dto: AssignTransportStudentDto) { this.assertSchool(user); return this.transport.assignStudent(user.schoolId, dto); }
  @Delete('assignments/:id') deactivateAssignment(@CurrentUser() user: { schoolId?: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string) { this.assertSchool(user); return this.transport.deactivateAssignment(user.schoolId, id); }
}
