import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AcademicService } from './academic.service';
import { AcademicController } from './academic.controller';
@Module({
  imports: [AuthModule],
  controllers: [AcademicController],
  providers: [AcademicService],
})
export class AcademicModule {}
