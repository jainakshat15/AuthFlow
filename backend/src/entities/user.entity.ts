import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
} from 'typeorm';
import { ProjectUser } from './project-user.entity';
import { UserIdentity } from './user-identity.entity';
import { RefreshToken } from './refresh-token.entity';

@Entity('user')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ unique: true })
  email!: string;

  @Column({ nullable: true })
  hashedPassword!: string;

  @Column({ nullable: true })
  name!: string;

  @Column({ default: false })
  emailVerified!: boolean;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @OneToMany(() => ProjectUser, (projectUser) => projectUser.user)
  projectUsers!: ProjectUser[];

  @OneToMany(() => UserIdentity, (identity) => identity.user)
  identities!: UserIdentity[];

  @OneToMany(() => RefreshToken, (token) => token.user)
  refreshTokens!: RefreshToken[];
}
