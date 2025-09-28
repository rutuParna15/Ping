// src/groups/entities/group.entity.ts
import { User } from 'src/users/entities/user.entity';
import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToMany, JoinTable, ManyToOne } from 'typeorm';

@Entity()
export class Group {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @ManyToOne(type => User)
  creator: User;

  @Column()
  creatorId: number;
  
  @ManyToMany(type => User, (user) => user.groups)
  @JoinTable()
  members: User[];

  @CreateDateColumn()
  createdAt: Date;
}