import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, Index } from 'typeorm';

@Entity('payments')
export class Payment {
    @PrimaryGeneratedColumn()
    id: number;

    @Column({ unique: true })
    @Index()
    payment_id: string;

    @Column()
    user_id: number;

    @Column()
    amount: number;

    @Column()
    status: string;

    @CreateDateColumn()
    created_at: Date;
}
