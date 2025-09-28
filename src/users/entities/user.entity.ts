import { Column, Entity, PrimaryGeneratedColumn, ManyToMany } from "typeorm";
import { Group } from 'src/groups/entities/group.entity';

@Entity()
export class User {
    @PrimaryGeneratedColumn()
    id: number;

    @Column()
    name: string;

    @Column({ unique: true })
    email: string;

    @Column()
    password: string;

    @Column({ default: 'user' })
    role: 'user' | 'admin';

    @ManyToMany(type => Group, (group) => group.members)
    groups: Group[];
}
