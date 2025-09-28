import {
  WebSocketGateway,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
  WebSocketServer,
} from '@nestjs/websockets';
import { JwtService } from '@nestjs/jwt';
import { Server, Socket } from 'socket.io';
import { ChatService } from './chat.service';
import { Inject, Logger, UnauthorizedException } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { UsersService } from 'src/users/users.service';

// Using a prefix helps organize keys in Redis
const USER_SOCKET_KEY_PREFIX = 'user_socket:';

@WebSocketGateway({ cors: true })
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(ChatGateway.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly chatService: ChatService,
    private readonly usersService: UsersService,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
  ) {}

  /**
   * Handles new client connections.
   * Verifies JWT, maps user ID to socket ID in Redis, and joins user to group rooms.
   */
  async handleConnection(client: Socket) {
    try {
      const authHeader = client.handshake.headers.authorization;
      if (!authHeader) {
        throw new UnauthorizedException('No Authorization header provided');
      }

      const token = authHeader.split(' ')[1];
      if (!token) {
        throw new UnauthorizedException('Malformed token');
      }

      const payload = this.jwtService.verify(token, {
        secret: process.env.JWT_SECRET,
      });

      // Attach user payload to the socket instance for later use
      client.data.user = payload; // payload contains { sub, email }
      const userId = payload.sub;

      // 1. Map userId to the current socket ID in Redis. ttl: 0 means it never expires.
      await this.cacheManager.set(`${USER_SOCKET_KEY_PREFIX}${userId}`, client.id, 0);
      // 2. Fetch the user and their groups to join the appropriate rooms.
      // Note: Ensure your usersService.findOne method fetches the 'groups' relation.
      const user = await this.usersService.findOne(userId);
      if (user && user.groups) {
        user.groups.forEach(group => {
          const roomName = `group:${group.id}`;
          client.join(roomName);
          this.logger.log(`User ${user.email} joined room: ${roomName}`);
        });
      }

      this.logger.log(`✅ User connected: ${payload.email} (Socket ID: ${client.id})`);

    } catch (err) {
      this.logger.warn(`Connection refused: ${err.message}`);
      client.disconnect();
    }
  }

  /**
   * Handles client disconnections.
   * Removes the user's socket mapping from Redis.
   */
  async handleDisconnect(client: Socket) {
    if (client.data.user) {
      const userId = client.data.user.sub;
      // 1. Clean up by removing the user's mapping from Redis.
      await this.cacheManager.del(`${USER_SOCKET_KEY_PREFIX}${userId}`);
      this.logger.log(`🔴 Client disconnected: ${client.data.user.email}`);
    } else {
      this.logger.log(`🔴 Anonymous client disconnected: ${client.id}`);
    }
  }

  /**
   * Handles incoming private messages.
   */
  @SubscribeMessage('send_private_message')
  async handlePrivateMessage(
    @MessageBody() data: { receiverId: number; content: string },
    @ConnectedSocket() client: Socket,
  ) {
    const sender = client.data.user;
    const { receiverId, content } = data;

    // Persist the message to the database
    const message = await this.chatService.saveMessage({
      senderId: sender.sub,
      receiverId: receiverId,
      content: content,
      groupId: null, // It's a private message
    });

    // Find the receiver's socket ID from Redis
    const receiverSocketId = await this.cacheManager.get<string>(
      `${USER_SOCKET_KEY_PREFIX}${receiverId}`,
    );

    // Emit the message to the sender for confirmation
    client.emit('receive_message', message);

    // If the receiver is online (socket ID found), send the message directly
    if (receiverSocketId) {
      this.server.to(receiverSocketId).emit('receive_message', message);
    }

    this.logger.debug(`👤 Private message from ${sender.email} to User ID ${receiverId}`);
  }

  /**
   * Handles incoming group messages.
   */
  @SubscribeMessage('send_group_message')
  async handleGroupMessage(
    @MessageBody() data: { groupId: number; content: string },
    @ConnectedSocket() client: Socket,
  ) {
    const sender = client.data.user;
    const { groupId, content } = data;

    // Persist the message to the database
    const message = await this.chatService.saveMessage({
      senderId: sender.sub,
      receiverId: null, // It's a group message
      groupId: groupId,
      content: content,
    });

    const roomName = `group:${groupId}`;
    // Broadcast the message to everyone in the group room
    this.server.to(roomName).emit('receive_message', message);

    this.logger.debug(`👥 Group message from ${sender.email} to Group ID ${groupId}`);
  }
}