// ============================================================================
// Guardian Bot - Ticket Model
// Business Logic Layer for Ticket Operations
// ============================================================================

import db from '../db.js';
import Guild from './Guild.js';

class Ticket {
  constructor(data) {
    if (!data || !data.ticket_id) {
      throw new Error('Ticket data is invalid or missing ticket_id');
    }

    this.ticketId = data.ticket_id;
    this.guildId = data.guild_id;
    this.userId = data.user_id;
    this.channelId = data.channel_id || null;
    this.category = data.category || null;
    this.status = data.status || 'open'; // open / closed / pending
    this.createdAt = data.created_at;
    this.closedAt = data.closed_at || null;
    this.subject = data.subject || 'No subject';
    this.messages = data.messages || []; // array of message objects
    this.staffId = data.staff_id || null;
    this.rating = data.rating || null; // user rating after closing
  }

  // ==========================================================================
  // STATIC FACTORY METHODS
  // ==========================================================================

  static get(ticketId) {
    const data = db.getTicket(ticketId);
    return data ? new Ticket(data) : null;
  }

  static getAllByGuild(guildId, status = null) {
    const tickets = db.getTicketsByGuild(guildId, status);
    return tickets.map(t => new Ticket(t));
  }

  static create(guildId, userId, subject = 'No subject', category = null) {
    const ticketData = db.createTicket(guildId, userId, subject, category);
    return new Ticket(ticketData);
  }

  // ==========================================================================
  // STATUS MANAGEMENT
  // ==========================================================================

  isOpen() {
    return this.status === 'open';
  }

  isClosed() {
    return this.status === 'closed';
  }

  close(closedByStaffId = null) {
    this.status = 'closed';
    this.closedAt = Math.floor(Date.now() / 1000);
    this.staffId = closedByStaffId;

    db.updateTicketStatus(this.ticketId, this.status, this.closedAt, this.staffId);
    return this;
  }

  reopen() {
    this.status = 'open';
    this.closedAt = null;
    this.staffId = null;

    db.updateTicketStatus(this.ticketId, this.status, this.closedAt, this.staffId);
    return this;
  }

  setRating(rating) {
    this.rating = rating;
    db.updateTicketRating(this.ticketId, rating);
    return this;
  }

  addMessage(message) {
    this.messages.push(message);
    db.addTicketMessage(this.ticketId, message);
    return this;
  }

  getMessages() {
    return this.messages;
  }

  // ==========================================================================
  // SLA / Auto-Close
  // ==========================================================================

  getAutoCloseTime() {
    const guild = Guild.get(this.guildId);
    return guild.getTicketSettings().autoCloseTime;
  }

  shouldAutoClose() {
    if (!this.isOpen()) return false;

    const autoCloseTime = this.getAutoCloseTime();
    const lastActivity = this.messages.length
      ? this.messages[this.messages.length - 1].timestamp
      : this.createdAt;

    return Math.floor(Date.now() / 1000) - lastActivity >= autoCloseTime;
  }

  // ==========================================================================
  // SERIALIZATION
  // ==========================================================================

  toJSON() {
    return {
      ticketId: this.ticketId,
      guildId: this.guildId,
      userId: this.userId,
      channelId: this.channelId,
      category: this.category,
      status: this.status,
      createdAt: this.createdAt,
      closedAt: this.closedAt,
      subject: this.subject,
      messages: this.messages,
      staffId: this.staffId,
      rating: this.rating
    };
  }
}

export default Ticket;