import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

function cents(value: unknown) { return Math.round(Number(value ?? 0) * 100); }
function csvCell(value: unknown) {
  let text = String(value ?? '');
  if (/^[\s]*[=+@-]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}

@Injectable()
export class SchoolReportsService {
  constructor(private readonly prisma: PrismaService) {}
  private dateRange(from?:string,to?:string) {
    const range:any={};
    if(from){const d=new Date(from);if(Number.isNaN(d.getTime()))throw new BadRequestException('Invalid from date');range.gte=d;}
    if(to){const d=new Date(to);if(Number.isNaN(d.getTime()))throw new BadRequestException('Invalid to date');range.lte=d;}
    if(from&&to&&range.gte>range.lte)throw new BadRequestException('From date must be on or before to date');
    return Object.keys(range).length?range:undefined;
  }
  async studentReportCard(schoolId:string,studentId:string,from?:string,to?:string) {
    const student=await this.prisma.student.findFirst({where:{id:studentId,schoolId},select:{id:true,admissionNo:true,firstName:true,lastName:true,classId:true,schoolClass:{select:{name:true}}}});
    if(!student)throw new NotFoundException('Student not found in this school');
    const dateRange=this.dateRange(from,to);
    const [results,attendance,homework,invoices]=await Promise.all([
      this.prisma.examResult.findMany({where:{schoolId,studentId,exam:dateRange?{examDate:dateRange}:undefined},orderBy:{exam:{examDate:'asc'}},select:{obtainedMarks:true,remarks:true,exam:{select:{title:true,examDate:true,totalMarks:true,subject:{select:{name:true,code:true}}}}}}),
      this.prisma.attendanceRecord.findMany({where:{schoolId,studentId,...(dateRange?{attendanceDate:dateRange}:{})},orderBy:{attendanceDate:'desc'},select:{attendanceDate:true,status:true}}),
      student.classId ? this.prisma.homework.findMany({where:{schoolId,classId:student.classId,...(dateRange?{createdAt:dateRange}:{})},orderBy:{createdAt:'desc'},select:{id:true,title:true,totalMarks:true,dueDate:true,submissions:{where:{schoolId,studentId},select:{id:true,responseText:true,submittedAt:true,teacherFeedback:true,obtainedMarks:true,gradedAt:true}}}}) : Promise.resolve([]),
      this.prisma.feeInvoice.findMany({where:{schoolId,studentId,...(dateRange?{dueDate:dateRange}:{})},orderBy:{dueDate:'desc'},select:{id:true,invoiceNo:true,amount:true,dueDate:true,status:true,payments:{select:{amount:true,paidAt:true,method:true}}}}),
    ]);
    const examObtained=results.reduce((n,r)=>n+cents(r.obtainedMarks),0);
    const examTotal=results.reduce((n,r)=>n+cents(r.exam.totalMarks),0);
    const attendanceSummary={total:attendance.length,present:attendance.filter(x=>x.status==='PRESENT').length,absent:attendance.filter(x=>x.status==='ABSENT').length,late:attendance.filter(x=>x.status==='LATE').length,leave:attendance.filter(x=>x.status==='LEAVE').length};
    const invoiceTotal=invoices.reduce((n,x)=>n+cents(x.amount),0);
    const paidTotal=invoices.reduce((n,x)=>n+x.payments.reduce((p,v)=>p+cents(v.amount),0),0);
    const homeworkItems=homework.map(x=>{const submission=x.submissions[0]??null;return {id:submission?.id??x.id,homework:{title:x.title,totalMarks:x.totalMarks,dueDate:x.dueDate},responseText:submission?.responseText??null,submittedAt:submission?.submittedAt??null,teacherFeedback:submission?.teacherFeedback??null,obtainedMarks:submission?.obtainedMarks??null,gradedAt:submission?.gradedAt??null,submissionStatus:submission?'SUBMITTED':'NOT_SUBMITTED'};});
    const homeworkGraded=homeworkItems.filter(x=>x.obtainedMarks!==null);
    const homeworkObtained=homeworkGraded.reduce((n,x)=>n+cents(x.obtainedMarks),0);
    const homeworkTotal=homeworkGraded.reduce((n,x)=>n+cents(x.homework.totalMarks),0);
    return {
      generatedAt:new Date().toISOString(),period:{from:from??null,to:to??null},student,
      academics:{exams:results.map(x=>({title:x.exam.title,date:x.exam.examDate,subject:x.exam.subject.name,obtainedMarks:x.obtainedMarks,totalMarks:x.exam.totalMarks,remarks:x.remarks})),examCount:results.length,obtainedMarks:(examObtained/100).toFixed(2),totalMarks:(examTotal/100).toFixed(2),percentage:examTotal?((examObtained/examTotal)*100).toFixed(2):null},
      attendance:{...attendanceSummary,records:attendance},
      homework:{assignedAssignments:homework.length,submitted:homeworkItems.filter(x=>x.submissionStatus==='SUBMITTED').length,graded:homeworkGraded.length,obtainedMarks:(homeworkObtained/100).toFixed(2),totalMarks:(homeworkTotal/100).toFixed(2),percentage:homeworkTotal?((homeworkObtained/homeworkTotal)*100).toFixed(2):null,items:homeworkItems},
      fees:{invoiceCount:invoices.length,invoicedPkr:(invoiceTotal/100).toFixed(2),paidPkr:(paidTotal/100).toFixed(2),outstandingPkr:(Math.max(0,invoiceTotal-paidTotal)/100).toFixed(2),invoices},
      currency:'PKR',
    };
  }
  async classExamResults(schoolId:string,examId:string) {
    const exam=await this.prisma.exam.findFirst({where:{id:examId,schoolId},select:{id:true,title:true,examDate:true,totalMarks:true,classId:true,schoolClass:{select:{name:true}},subject:{select:{name:true,code:true}}}});
    if(!exam)throw new NotFoundException('Exam not found in this school');
    const [students,results]=await Promise.all([
      this.prisma.student.findMany({where:{schoolId,classId:exam.classId,isActive:true},orderBy:[{firstName:'asc'},{lastName:'asc'}],select:{id:true,admissionNo:true,firstName:true,lastName:true}}),
      this.prisma.examResult.findMany({where:{schoolId,examId},select:{studentId:true,obtainedMarks:true,remarks:true}}),
    ]);
    const byStudent=new Map(results.map(r=>[r.studentId,r]));
    const ranked=students.map(student=>({student,obtainedMarks:byStudent.get(student.id)?.obtainedMarks??null,remarks:byStudent.get(student.id)?.remarks??null,percentage:byStudent.has(student.id)?(Number(byStudent.get(student.id)!.obtainedMarks)/Number(exam.totalMarks)*100).toFixed(2):null})).sort((a,b)=>(Number(b.obtainedMarks??-1)-Number(a.obtainedMarks??-1))||a.student.admissionNo.localeCompare(b.student.admissionNo));
    let rank=0;let previous:number|null=null;
    const rows=ranked.map((row,index)=>{const score=row.obtainedMarks===null?null:Number(row.obtainedMarks);if(score!==null&&score!==previous)rank=index+1;if(score!==null)previous=score;return {...row,rank:score===null?null:rank};});
    return {exam:{id:exam.id,title:exam.title,date:exam.examDate,className:exam.schoolClass.name,subject:exam.subject.name,totalMarks:exam.totalMarks},summary:{students:students.length,graded:rows.filter(x=>x.obtainedMarks!==null).length,notGraded:rows.filter(x=>x.obtainedMarks===null).length},rows};
  }
  async exportClassExamCsv(schoolId:string,examId:string) {
    const report=await this.classExamResults(schoolId,examId);
    const rows=[['Admission No','Student','Class','Subject','Exam','Obtained Marks','Total Marks','Percentage','Rank','Remarks'],...report.rows.map(r=>[r.student.admissionNo,r.student.firstName+' '+(r.student.lastName??''),report.exam.className,report.exam.subject,report.exam.title,r.obtainedMarks??'',report.exam.totalMarks,r.percentage??'',r.rank??'',r.remarks??''])];
    return '\uFEFF'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n');
  }
}
