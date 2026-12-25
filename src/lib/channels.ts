import { Bell, Mail, MessageCircle, MessageSquare, Phone, type LucideIcon } from "lucide-react";

import type { Channel } from "./types";

export const channelInfo: Record<Channel, { label: string; icon: LucideIcon }> = {
  push: { label: "Push", icon: Bell },
  slack: { label: "Slack", icon: MessageSquare },
  sms: { label: "SMS", icon: MessageCircle },
  voice: { label: "Phone call", icon: Phone },
  email: { label: "Email", icon: Mail },
};

/** What a channel is called in the middle of a sentence. */
export const channelName = (channel: Channel) => ({ push: "push", slack: "Slack", sms: "SMS", voice: "phone calls", email: "email" })[channel];
