import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity()
export class Message {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  senderId: number;

  @Column({ type: 'int', nullable: true }) 
  receiverId: number | null;

  @Column({ type: 'int', nullable: true }) 
  groupId: number | null;

  @Column()
  content: string;

  @CreateDateColumn()
  timestamp: Date;
}
