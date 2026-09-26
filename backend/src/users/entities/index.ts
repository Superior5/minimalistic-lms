import { Role } from './role.entity';
import { StudentProfile } from './student-profile.entity';
import { TeacherProfile } from './teacher-profile.entity';
import { UserRole } from './user-role.entity';
import { User } from './user.entity';

export const entities = [User, Role, UserRole, TeacherProfile, StudentProfile];

export { Role, StudentProfile, TeacherProfile, User, UserRole };
