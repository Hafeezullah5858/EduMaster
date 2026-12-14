import { Body, Controller, ForbiddenException, Get, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { PortalAuthGuard } from '../auth/portal-auth.guard';
import { PortalService } from './portal.service';
import { SchoolAnnouncementsService } from '../school-announcements/school-announcements.service';
import { CreateHomeworkDto, HomeworkFeedbackDto, SubmitHomeworkDto } from './homework.dto';
import { TeacherAttendanceDto, TeacherResultDto } from './teacher-workflows.dto';
import { SendParentTeacherMessageDto } from './messaging.dto';

type PortalUser = { sub: string; schoolId: string; role: string; portal: true };

@Controller('portal')
@UseGuards(PortalAuthGuard)
export class PortalController {
  constructor(private readonly portal: PortalService, private readonly schoolAnnouncements: SchoolAnnouncementsService) {}


  @Get('messages/:studentId/:counterpartId') messages(@CurrentUser() user: PortalUser, @Param('studentId', new ParseUUIDPipe()) studentId: string, @Param('counterpartId', new ParseUUIDPipe()) counterpartId: string) {
    if (user.role !== 'parent' && user.role !== 'teacher') throw new ForbiddenException('Parent or teacher portal access required');
    return this.portal.listParentTeacherMessages(user.sub, user.schoolId, user.role, studentId, counterpartId);
  }

  @Post('messages') sendMessage(@CurrentUser() user: PortalUser, @Body() dto: SendParentTeacherMessageDto) {
    if (user.role !== 'parent' && user.role !== 'teacher') throw new ForbiddenException('Parent or teacher portal access required');
    return this.portal.sendParentTeacherMessage(user.sub, user.schoolId, user.role, dto);
  }

  @Get('notifications')
  notifications(@CurrentUser() user: PortalUser, @Query('unreadOnly') unreadOnly?: string) {
    if (!['student','parent','teacher'].includes(user.role)) throw new ForbiddenException('Student, parent or teacher portal access required');
    return this.portal.notifications(user.sub, user.schoolId, unreadOnly === 'true');
  }

  @Post('notifications/:id/read')
  markNotificationRead(@CurrentUser() user: PortalUser, @Param('id', new ParseUUIDPipe()) id: string) {
    if (!['student','parent','teacher'].includes(user.role)) throw new ForbiddenException('Student, parent or teacher portal access required');
    return this.portal.markNotificationRead(user.sub, user.schoolId, id);
  }

  @Post('notifications/read-all')
  markAllNotificationsRead(@CurrentUser() user: PortalUser) {
    if (!['student','parent','teacher'].includes(user.role)) throw new ForbiddenException('Student, parent or teacher portal access required');
    return this.portal.markAllNotificationsRead(user.sub, user.schoolId);
  }

  @Get('announcements') announcements(@CurrentUser() user: PortalUser) {
    if (!['student','teacher','parent'].includes(user.role)) throw new ForbiddenException('Student, teacher or parent portal access required');
    return this.schoolAnnouncements.portalFeed(user.sub, user.schoolId, user.role);
  }

  @Get('experience-config/:area') experienceConfig(@CurrentUser() user: PortalUser, @Param('area') area: string) { return this.portal.experienceConfig(user.sub, user.schoolId, user.role, area); }

  @Get('school-branding') schoolBranding(@CurrentUser() user: PortalUser) { return this.portal.schoolBranding(user.sub, user.schoolId, user.role); }

  @Get('me') me(@CurrentUser() user: PortalUser) { return this.portal.me(user.sub, user.schoolId, user.role); }

  @Get('student/overview') studentOverview(@CurrentUser() user: PortalUser) {
    if (user.role !== 'student') throw new ForbiddenException('Student portal access required');
    return this.portal.studentOverview(user.sub, user.schoolId);
  }

  @Get('parent/children') parentChildren(@CurrentUser() user: PortalUser) {
    if (user.role !== 'parent') throw new ForbiddenException('Parent portal access required');
    return this.portal.parentChildren(user.sub, user.schoolId);
  }

  @Get('student/learning') studentLearning(@CurrentUser() user: PortalUser) {
    if (user.role !== 'student') throw new ForbiddenException('Student portal access required');
    return this.portal.studentLearning(user.sub, user.schoolId);
  }

  @Get('teacher/workspace') teacherWorkspace(@CurrentUser() user: PortalUser) {
    if (user.role !== 'teacher') throw new ForbiddenException('Teacher portal access required');
    return this.portal.teacherWorkspace(user.sub, user.schoolId);
  }

  @Post('teacher/homework') createHomework(@CurrentUser() user: PortalUser, @Body() dto: CreateHomeworkDto) {
    if (user.role !== 'teacher') throw new ForbiddenException('Teacher portal access required');
    return this.portal.createHomework(user.sub, user.schoolId, dto);
  }

  @Post('student/homework/:homeworkId/submit') submitHomework(@CurrentUser() user: PortalUser, @Param('homeworkId', new ParseUUIDPipe()) homeworkId: string, @Body() dto: SubmitHomeworkDto) {
    if (user.role !== 'student') throw new ForbiddenException('Student portal access required');
    return this.portal.submitHomework(user.sub, user.schoolId, homeworkId, dto.responseText);
  }

  @Get('teacher/homework/:homeworkId/submissions') homeworkSubmissions(@CurrentUser() user: PortalUser, @Param('homeworkId', new ParseUUIDPipe()) homeworkId: string) {
    if (user.role !== 'teacher') throw new ForbiddenException('Teacher portal access required');
    return this.portal.homeworkSubmissions(user.sub, user.schoolId, homeworkId);
  }

  @Post('teacher/homework/feedback') homeworkFeedback(@CurrentUser() user: PortalUser, @Body() dto: HomeworkFeedbackDto) {
    if (user.role !== 'teacher') throw new ForbiddenException('Teacher portal access required');
    return this.portal.homeworkFeedback(user.sub, user.schoolId, dto.submissionId, dto.feedback, dto.obtainedMarks);
  }

  @Get('teacher/profile') teacherProfile(@CurrentUser() user: PortalUser) {
    if (user.role !== 'teacher') throw new ForbiddenException('Teacher portal access required');
    return this.portal.teacherProfile(user.sub, user.schoolId);
  }

  @Get('teacher/classes/:classId/students') teacherClassStudents(@CurrentUser() user: PortalUser, @Param('classId', new ParseUUIDPipe()) classId: string) {
    if (user.role !== 'teacher') throw new ForbiddenException('Teacher portal access required');
    return this.portal.teacherClassStudents(user.sub, user.schoolId, classId);
  }

  @Get('teacher/classes/:classId/exams') teacherClassExams(@CurrentUser() user: PortalUser, @Param('classId', new ParseUUIDPipe()) classId: string) {
    if (user.role !== 'teacher') throw new ForbiddenException('Teacher portal access required');
    return this.portal.teacherClassExams(user.sub, user.schoolId, classId);
  }

  @Post('teacher/attendance') markTeacherAttendance(@CurrentUser() user: PortalUser, @Body() dto: TeacherAttendanceDto) {
    if (user.role !== 'teacher') throw new ForbiddenException('Teacher portal access required');
    return this.portal.markTeacherAttendance(user.sub, user.schoolId, dto);
  }

  @Post('teacher/results') saveTeacherResult(@CurrentUser() user: PortalUser, @Body() dto: TeacherResultDto) {
    if (user.role !== 'teacher') throw new ForbiddenException('Teacher portal access required');
    return this.portal.saveTeacherResult(user.sub, user.schoolId, dto);
  }
}
