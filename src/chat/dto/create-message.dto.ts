export class CreateMessageDto {
  senderId: number;
  content: string;
  receiverId?: number | null; // Allows 'number', 'undefined', OR 'null'
  groupId?: number | null;    // Allows 'number', 'undefined', OR 'null'
}