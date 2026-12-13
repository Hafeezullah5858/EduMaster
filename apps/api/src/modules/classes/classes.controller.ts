import { Body, Controller, Delete, ForbiddenException, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { CreateClassDto, UpdateClassDto } from './classes.dto';
import { ClassesService } from './classes.service';

@Controller('classes')
@UseGuards(JwtAuthGuard)
export class ClassesController {
  constructor(private readonly classes: ClassesService) {}
  @Get() list(@CurrentUser() user: { schoolId?: string; role: string }) {
    this.assertSchoolContext(user.schoolId);
    if (!['school_admin', 'teacher', 'super_admin'].includes(user.role)) throw new ForbiddenException('Role cannot view school classes');
    return this.classes.list(user.schoolId);
  }
  @Post() create(@CurrentUser() user: { schoolId: string; role: string }, @Body() dto: CreateClassDto) {
    this.assertSchoolContext(user.schoolId);
    if (!['school_admin', 'super_admin'].includes(user.role)) throw new ForbiddenException('Only school administrators can manage classes');
    return this.classes.create(user.schoolId, dto);
  }
  @Patch(':id') update(@CurrentUser() user: { schoolId: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string, @Body() dto: UpdateClassDto) {
    this.assertSchoolContext(user.schoolId);
    if (!['school_admin', 'super_admin'].includes(user.role)) throw new ForbiddenException('Only school administrators can manage classes');
    return this.classes.update(user.schoolId, id, dto);
  }
  @Delete(':id') remove(@CurrentUser() user: { schoolId: string; role: string }, @Param('id', new ParseUUIDPipe()) id: string) {
    this.assertSchoolContext(user.schoolId);
    if (!['school_admin', 'super_admin'].includes(user.role)) throw new ForbiddenException('Only school administrators can manage classes');
    return this.classes.remove(user.schoolId, id);
  }
  private assertSchoolContext(schoolId?: string): asserts schoolId is string {
    if (!schoolId?.trim()) throw new ForbiddenException('A school-scoped account is required');
  }
}
