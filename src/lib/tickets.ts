import { getSupabaseClient } from './supabase';

export type Ticket = {
  ticket_id: string;
  ticket_code: string;
  status: string | null;
  issued_at: string | null;
  expires_at: string | null;
  redeemed_at: string | null;
  created_at?: string | null;
};

export async function getTicketByCode(ticketCode: string): Promise<Ticket | null> {
  const normalizedTicketCode = ticketCode.trim();

  if (!normalizedTicketCode) {
    return null;
  }

  const { data, error } = await getSupabaseClient()
    .from('tickets')
    .select('ticket_id, ticket_code, status, issued_at, expires_at, redeemed_at, created_at')
    .eq('ticket_code', normalizedTicketCode)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data as Ticket | null;
}

export async function validateAndRedeemTicket({
  ticketCode,
  stationId,
  latitude,
  longitude,
}: {
  ticketCode: string;
  stationId?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}) {
  const normalizedTicketCode = ticketCode.trim();

  if (!normalizedTicketCode) {
    throw new Error('Ticket code is required.');
  }

  const ticket = await getTicketByCode(normalizedTicketCode);

  if (!ticket) {
    throw new Error('Invalid ticket code.');
  }

  if (ticket.status && ticket.status !== 'active') {
    throw new Error(`Ticket has already been ${ticket.status}.`);
  }

  if (ticket.expires_at) {
    const expiresAt = new Date(ticket.expires_at);
    if (Number.isNaN(expiresAt.getTime()) || expiresAt <= new Date()) {
      throw new Error('Ticket has expired.');
    }
  }

  const supabase = getSupabaseClient();

  const { error: updateError } = await supabase
    .from('tickets')
    .update({
      status: 'redeemed',
      redeemed_at: new Date().toISOString(),
    })
    .eq('ticket_id', ticket.ticket_id);

  if (updateError) {
    throw updateError;
  }

  const { error: eventError } = await supabase.from('scan_events').insert({
    station_id: stationId ?? 'unknown-station',
    patient_token: ticket.ticket_code,
    server_timestamp: new Date().toISOString(),
    latitude: latitude ?? null,
    longitude: longitude ?? null,
    status: 'success',
    ticket_id: ticket.ticket_id,
    failure_reason: null,
  });

  if (eventError) {
    throw eventError;
  }

  return {
    ticket_id: ticket.ticket_id,
    ticket_code: ticket.ticket_code,
    status: 'redeemed',
  };
}
