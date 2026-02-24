/**
 * Build a WhatsApp share URL with pre-filled message.
 * Use encodeURIComponent for the message body.
 */
export function buildWhatsAppUrl(phone: string, message: string): string {
	const clean = phone.replace(/\D/g, '');
	const num = clean.startsWith('0') ? '234' + clean.slice(1) : clean.startsWith('234') ? clean : '234' + clean;
	const text = encodeURIComponent(message);
	return `https://wa.me/${num}?text=${text}`;
}

export function formatCallReminderMessage(opts: {
	clientName: string;
	projectName: string;
	date: string;
	time: string;
	agenda: string;
	meetingLink: string;
}): string {
	const { clientName, projectName, date, time, agenda, meetingLink } = opts;
	return `Hello ${clientName},

This is a reminder for our scheduled meeting regarding ${projectName}.

📅 Date: ${date}
⏰ Time: ${time}
📝 Agenda:
${agenda}

Meeting Link:
${meetingLink}

Please confirm availability.`;
}
