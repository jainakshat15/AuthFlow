import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
} from 'typeorm';
import { ProjectUser } from './project-user.entity';
import { ActivityLog } from './activity-log.entity';

@Entity('project')
export class Project {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  name!: string;

  @Column({ unique: true, nullable: true })
  domain!: string;

  @Column({ unique: true })
  apiKey!: string;

  @Column({ nullable: true })
  webhookUrl!: string;

  @Column({ default: true })
  isActive!: boolean;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @OneToMany(() => ProjectUser, (projectUser) => projectUser.project)
  projectUsers!: ProjectUser[];

  @OneToMany(() => ActivityLog, (log) => log.project)
  activityLogs!: ActivityLog[];
}
