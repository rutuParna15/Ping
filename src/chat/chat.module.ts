import { Module } from '@nestjs/common';
import { ChatGateway } from './chat.gateway';
import { ChatService } from './chat.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Message } from './entities/message.entity';
import { JwtModule } from '@nestjs/jwt';
import { AuthModule } from 'src/auth/auth.module';
import { UsersModule } from 'src/users/users.module'; 

@Module({
  imports: [
    AuthModule,
    UsersModule,
    TypeOrmModule.forFeature([Message]),
    JwtModule.register({
        secret: process.env.JWT_SECRET || 'defaultSecret',
        signOptions: { expiresIn: '1h' },
    }),
  ],
  providers: [ChatGateway, ChatService],
})
export class ChatModule {}
