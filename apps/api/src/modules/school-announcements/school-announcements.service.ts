import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateSchoolAnnouncementDto, UpdateSchoolAnnouncementDto } from './school-announcements.dto';

@Injectable()
export class SchoolAnnouncementsService {
  constructor(private readonly prisma:PrismaService){}
  list(schoolId:string,includeUnpublished=false){return this.prisma.schoolAnnouncement.findMany({where:{schoolId,...(includeUnpublished?{}:{isPublished:true})},orderBy:{publishedAt:'desc'},take:200,include:{schoolClass:{select:{id:true,name:true}}}});}
  async create(schoolId:string,actorUserId:string,dto:CreateSchoolAnnouncementDto){
    const classTarget=dto.audience==='CLASS';
    if(classTarget&&!dto.classId)throw new BadRequestException('Select a class for a class-targeted announcement');
    if(!classTarget&&dto.classId)throw new BadRequestException('A class can only be selected for class-targeted announcements');
    if(dto.classId){const klass=await this.prisma.schoolClass.findFirst({where:{id:dto.classId,schoolId},select:{id:true}});if(!klass)throw new NotFoundException('Class not found in this school');}
    const expiresAt=dto.expiresAt?new Date(dto.expiresAt):null;
    if(expiresAt&&expiresAt<=new Date())throw new BadRequestException('Expiry must be in the future');
    const row=await this.prisma.schoolAnnouncement.create({data:{schoolId,createdByUserId:actorUserId,title:dto.title.trim(),body:dto.body.trim(),audience:dto.audience as any,classId:dto.classId??null,expiresAt},include:{schoolClass:{select:{id:true,name:true}}}});
    await this.prisma.platformAuditLog.create({data:{actorUserId,action:'school.announcement.created',entityType:'school_announcement',entityId:row.id,metadata:{schoolId,audience:dto.audience,classId:dto.classId??null}}});
    return row;
  }
  async update(schoolId:string,actorUserId:string,id:string,dto:UpdateSchoolAnnouncementDto){
    const existing=await this.prisma.schoolAnnouncement.findFirst({where:{id,schoolId},select:{id:true}});
    if(!existing)throw new NotFoundException('Announcement not found in this school');
    const expiresAt=dto.expiresAt?new Date(dto.expiresAt):undefined;
    if(expiresAt&&expiresAt<=new Date())throw new BadRequestException('Expiry must be in the future');
    const row=await this.prisma.schoolAnnouncement.update({where:{id},data:{title:dto.title?.trim(),body:dto.body?.trim(),isPublished:dto.isPublished,expiresAt},include:{schoolClass:{select:{id:true,name:true}}}});
    await this.prisma.platformAuditLog.create({data:{actorUserId,action:'school.announcement.updated',entityType:'school_announcement',entityId:id,metadata:{schoolId,isPublished:row.isPublished}}});
    return row;
  }
  async remove(schoolId:string,actorUserId:string,id:string){
    const existing=await this.prisma.schoolAnnouncement.findFirst({where:{id,schoolId},select:{id:true,title:true}});
    if(!existing)throw new NotFoundException('Announcement not found in this school');
    await this.prisma.$transaction(async tx=>{
      await tx.schoolAnnouncement.delete({where:{id}});
      await tx.platformAuditLog.create({data:{actorUserId,action:'school.announcement.deleted',entityType:'school_announcement',entityId:id,metadata:{schoolId,title:existing.title}}});
    });
    return {deleted:true,id};
  }
  async portalFeed(accountId:string,schoolId:string,role:string){
    const now=new Date();
    const account=await this.prisma.portalAccount.findFirst({where:{id:accountId,schoolId,role:role.toUpperCase() as any,isActive:true,revokedAt:null},select:{studentId:true,teacherId:true,guardianId:true}});
    if(!account)throw new NotFoundException('Active portal account not found');
    let audience:any[]=[];
    if(role==='student'){
      if(!account.studentId)throw new NotFoundException('Student profile is not linked');
      const student=await this.prisma.student.findFirst({where:{id:account.studentId,schoolId,isActive:true},select:{classId:true}});
      if(!student)throw new NotFoundException('Active student profile not found');
      audience=[{audience:'ALL'},{audience:'STUDENTS'},...(student.classId?[{audience:'CLASS',classId:student.classId}]:[])];
    }else if(role==='teacher'){
      if(!account.teacherId)throw new NotFoundException('Teacher profile is not linked');
      const assignments=await this.prisma.classTeacher.findMany({where:{schoolId,teacherId:account.teacherId},select:{classId:true}});
      const classIds=assignments.map(x=>x.classId);
      audience=[{audience:'ALL'},{audience:'TEACHERS'},...(classIds.length?[{audience:'CLASS',classId:{in:classIds}}]:[])];
    }else if(role==='parent'){
      if(!account.guardianId)throw new NotFoundException('Parent profile is not linked');
      const links=await this.prisma.studentGuardian.findMany({where:{guardianId:account.guardianId,student:{schoolId,isActive:true}},select:{student:{select:{classId:true}}}});
      const classIds=[...new Set(links.map(x=>x.student.classId).filter((x):x is string=>!!x))];
      audience=[{audience:'ALL'},{audience:'PARENTS'},...(classIds.length?[{audience:'CLASS',classId:{in:classIds}}]:[])];
    }else throw new NotFoundException('Unsupported portal role');
    return this.prisma.schoolAnnouncement.findMany({where:{schoolId,isPublished:true,OR:[{expiresAt:null},{expiresAt:{gte:now}}],AND:[{OR:audience}]},orderBy:{publishedAt:'desc'},take:100,select:{id:true,title:true,body:true,audience:true,publishedAt:true,expiresAt:true,schoolClass:{select:{name:true}}}});
  }
}
