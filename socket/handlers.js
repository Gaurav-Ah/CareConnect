const { Op } = require('sequelize');
const { ChatMessage, User } = require('../models');
const { generateSupportReply } = require('../services/geminiService');

module.exports = (io, socket) => {
  socket.join(`user_${socket.userId}`);

  socket.on('join_room', (roomName) => {
    if (typeof roomName !== 'string' || !roomName.trim() || roomName.length > 64) return;
    socket.join(roomName.trim());
    socket.to(roomName.trim()).emit('user_joined', {
      user_id: socket.userId,
      message: 'User joined the room'
    });
  });

  socket.on('leave_room', (roomName) => {
    if (typeof roomName !== 'string' || !roomName.trim()) return;
    socket.leave(roomName.trim());
    socket.to(roomName.trim()).emit('user_left', {
      user_id: socket.userId,
      message: 'User left the room'
    });
  });

  socket.on('send_message', async (data) => {
    try {
      const { recipient_id, message, message_type = 'text', chat_room, is_ai_chat = false } = data || {};

      if (!message || typeof message !== 'string' || message.trim().length === 0) {
        socket.emit('error', { message: 'Message cannot be empty' });
        return;
      }

      if (message.length > 2000) {
        socket.emit('error', { message: 'Message too long' });
        return;
      }

      const sender = await User.findByPk(socket.userId, {
        attributes: ['id', 'first_name', 'last_name', 'profile_picture', 'role']
      });

      if (!sender) {
        socket.emit('error', { message: 'Sender not found' });
        return;
      }

      const trimmedMessage = message.trim();
      const chatMessage = await ChatMessage.create({
        sender_id: socket.userId,
        recipient_id: is_ai_chat ? null : recipient_id || null,
        message: trimmedMessage,
        message_type,
        chat_room: chat_room || null,
        is_ai_chat: Boolean(is_ai_chat)
      });

      const messageData = {
        id: chatMessage.id,
        sender_id: socket.userId,
        sender_name: `${sender.first_name} ${sender.last_name}`,
        sender_role: sender.role,
        message: chatMessage.message,
        message_type: chatMessage.message_type,
        created_at: chatMessage.created_at,
        chat_room: chatMessage.chat_room,
        is_ai_chat: chatMessage.is_ai_chat
      };

      if (recipient_id && !is_ai_chat) {
        io.to(`user_${recipient_id}`).emit('new_message', messageData);
        socket.emit('message_sent', messageData);
      } else if (chat_room) {
        socket.to(chat_room).emit('new_message', messageData);
        socket.emit('message_sent', messageData);
      } else if (is_ai_chat) {
        socket.emit('message_sent', messageData);

        const recentHistory = await ChatMessage.findAll({
          where: {
            is_ai_chat: true,
            [Op.or]: [{ sender_id: socket.userId }, { recipient_id: socket.userId }]
          },
          order: [['created_at', 'DESC']],
          limit: 8
        });

        const { reply, provider } = await generateSupportReply(trimmedMessage, recentHistory.reverse());

        const aiMessage = await ChatMessage.create({
          sender_id: null,
          recipient_id: socket.userId,
          message: reply,
          message_type: 'ai_response',
          is_ai_chat: true,
          ai_context: { provider }
        });

        socket.emit('new_message', {
          id: aiMessage.id,
          sender_id: null,
          sender_name: 'CareConnect AI',
          sender_role: 'ai',
          message: aiMessage.message,
          message_type: 'ai_response',
          created_at: aiMessage.created_at,
          is_ai_chat: true
        });
      }
    } catch (error) {
      console.error('Socket message error:', error);
      socket.emit('error', { message: 'Failed to send message' });
    }
  });

  socket.on('typing_start', (data = {}) => {
    const { recipient_id, chat_room } = data;
    if (recipient_id) {
      socket.to(`user_${recipient_id}`).emit('user_typing', { user_id: socket.userId, typing: true });
    } else if (chat_room) {
      socket.to(chat_room).emit('user_typing', { user_id: socket.userId, typing: true, room: chat_room });
    }
  });

  socket.on('typing_stop', (data = {}) => {
    const { recipient_id, chat_room } = data;
    if (recipient_id) {
      socket.to(`user_${recipient_id}`).emit('user_typing', { user_id: socket.userId, typing: false });
    } else if (chat_room) {
      socket.to(chat_room).emit('user_typing', { user_id: socket.userId, typing: false, room: chat_room });
    }
  });

  socket.on('message_read', async (data = {}) => {
    try {
      const { message_id } = data;
      if (!message_id) return;

      await ChatMessage.update(
        { is_read: true, read_at: new Date() },
        { where: { id: message_id, recipient_id: socket.userId } }
      );

      const message = await ChatMessage.findByPk(message_id);
      if (message && message.sender_id) {
        io.to(`user_${message.sender_id}`).emit('message_read_receipt', {
          message_id,
          read_by: socket.userId,
          read_at: new Date()
        });
      }
    } catch (error) {
      console.error('Message read error:', error);
    }
  });

  socket.on('update_status', (status) => {
    socket.broadcast.emit('user_status_update', {
      user_id: socket.userId,
      status,
      timestamp: new Date()
    });
  });

  socket.on('disconnect', () => {
    socket.broadcast.emit('user_status_update', {
      user_id: socket.userId,
      status: 'offline',
      timestamp: new Date()
    });
  });

  socket.on('error', (error) => {
    console.error('Socket error:', error);
  });
};
