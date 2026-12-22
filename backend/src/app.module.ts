import { validationOptions } from './common/validation';
import { StudentsModule } from './students/students.module';
import { CoursesModule } from './courses/courses.module';
import { AcademicModule } from './academic/academic.module';
import { GroupsModule } from './groups/groups.module';
import { APP_PIPE } from '@nestjs/core';
import { Module, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TeachersModule } from './admin/teachers/teachers.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { getDatabaseOptions } from './database/database.config';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({ useFactory: () => getDatabaseOptions() }),
    UsersModule,
    AuthModule,
    TeachersModule,
    AcademicModule,
    GroupsModule,
    StudentsModule,
    CoursesModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe(validationOptions),
    },
  ],
})
export class AppModule {}
