import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateAdminHomeworkDto, GradeAdminHomeworkDto, UpdateAdminHomeworkDto } from './homework-admin.dto';

@Injectable()
export class HomeworkAdminService {
  constructor(private readonly prisma: PrismaService) {}
  list(schoolId:string, includeArchived=false) {
    return this.prisma.homework.findMany({where:{schoolId,...(includeArchived?{}:{isActive:true})},orderBy:{createdAt:'desc'},take:300,include:{schoolClass:{select:{id:true,name:true}},teacher:{select:{id:true,employeeNo:true,firstName:true,lastName:true}},_count:{select:{submissions:true}}}});
  }
  async create(schoolId:string, actorUserId:string, dto:CreateAdminHomeworkDto) {
    const [klass,teacher,assignment]=await Promise.all([
      this.prisma.schoolClass.findFirst({where:{id:dto.classId,schoolId},select:{id:true}}),
      this.prisma.teacher.findFirst({where:{id:dto.teacherId,schoolId,isActive:true},select:{id:true}}),
      this.prisma.classTeacher.findFirst({where:{schoolId,classId:dto.classId,teacherId:dto.teacherId},select:{id:true}}),
    ]);
    if(!klass||!teacher||!assignment)throw new NotFoundException('Choose a class and an active teacher assigned to that class');
    const dueDate=dto.dueDate?new Date(dto.dueDate):null;
    if(dueDate&&Number.isNaN(dueDate.getTime()))throw new BadRequestException('Invalid homework due date');
    const homework=await this.prisma.homework.create({data:{schoolId,classId:klass.id,teacherId:teacher.id,title:dto.title.trim(),instructions:dto.instructions.trim(),dueDate,totalMarks:new Prisma.Decimal(dto.totalMarks)},include:{schoolClass:{select:{id:true,name:true}},teacher:{select:{id:true,firstName:true,lastName:true}},_count:{select:{submissions:true}}}});
    await this.prisma.platformAuditLog.create({data:{actorUserId,action:'homework.admin.created',entityType:'homework',entityId:homework.id,metadata:{schoolId,classId:klass.id,teacherId:teacher.id,totalMarks:dto.totalMarks}}});
    return homework;
  }
  async update(schoolId:string,actorUserId:string,id:string,dto:UpdateAdminHomeworkDto) {
    const current=await this.prisma.homework.findFirst({where:{id,schoolId},include:{_count:{select:{submissions:true}}}});
    if(!current)throw new NotFoundException('Homework not found in this school');
    const totalMarks=dto.totalMarks===undefined?current.totalMarks:new Prisma.Decimal(dto.totalMarks);
    if(dto.totalMarks!==undefined&&current._count.submissions>0){const highest=await this.prisma.homeworkSubmission.aggregate({where:{schoolId,homeworkId:id},_max:{obtainedMarks:true}});if(highest._max.obtainedMarks&&highest._max.obtainedMarks.greaterThan(totalMarks))throw new ConflictException('Total marks cannot be lower than an already awarded score');}
    const updated=await this.prisma.homework.update({where:{id},data:{title:dto.title?.trim(),instructions:dto.instructions?.trim(),dueDate:dto.dueDate?new Date(dto.dueDate):undefined,totalMarks,isActive:dto.isActive},include:{schoolClass:{select:{id:true,name:true}},teacher:{select:{id:true,firstName:true,lastName:true}},_count:{select:{submissions:true}}}});
    await this.prisma.platformAuditLog.create({data:{actorUserId,action:'homework.admin.updated',entityType:'homework',entityId:id,metadata:{schoolId,isActive:updated.isActive,totalMarks:updated.totalMarks.toString()}}});
    return updated;
  }
  async submissions(schoolId:string,homeworkId:string) {
    const homework=await this.prisma.homework.findFirst({where:{id:homeworkId,schoolId},select:{id:true,title:true,totalMarks:true,schoolClass:{select:{name:true}}}});
    if(!homework)throw new NotFoundException('Homework not found in this school');
    const items=await this.prisma.homeworkSubmission.findMany({where:{schoolId,homeworkId},orderBy:{submittedAt:'desc'},include:{student:{select:{id:true,admissionNo:true,firstName:true,lastName:true}}}});
    return {homework,submissions:items};
  }
  async grade(schoolId:string,actorUserId:string,homeworkId:string,submissionId:string,dto:GradeAdminHomeworkDto) {
    const homework=await this.prisma.homework.findFirst({where:{id:homeworkId,schoolId},select:{id:true,totalMarks:true}});
    if(!homework)throw new NotFoundException('Homework not found in this school');
    if(dto.obtainedMarks>Number(homework.totalMarks))throw new BadRequestException('Obtained marks cannot exceed homework total marks');
    const submission=await this.prisma.homeworkSubmission.findFirst({where:{id:submissionId,homeworkId,schoolId},select:{id:true}});
    if(!submission)throw new NotFoundException('Submission not found for this homework');
    const updated=await this.prisma.homeworkSubmission.update({where:{id:submissionId},data:{obtainedMarks:new Prisma.Decimal(dto.obtainedMarks),teacherFeedback:dto.feedback?.trim()||null,gradedAt:new Date()},select:{id:true,obtainedMarks:true,teacherFeedback:true,gradedAt:true}});
    await this.prisma.platformAuditLog.create({data:{actorUserId,action:'homework.admin.graded',entityType:'homework_submission',entityId:submissionId,metadata:{schoolId,homeworkId,obtainedMarks:dto.obtainedMarks}}});
    return updated;
  }
}
