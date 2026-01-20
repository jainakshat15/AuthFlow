import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  Unique,
  CreateDateColumn,
} from 'typeorm';
import { User } from './user.entity';

@Entity('user_identity')
@Unique(['provider', 'providerId'])
export class UserIdentity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  userId!: string;

  @Column()
  provider!: string; // e.g., 'google', 'microsoft', 'github'

  @Column()
  providerId!: string;

  @Column({ type: 'jsonb', nullable: true })
  providerData!: Record<string, any>;

  @CreateDateColumn()
  createdAt!: Date;

  @ManyToOne(() => User, (user) => user.identities, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user!: User;
}
