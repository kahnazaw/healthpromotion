import { insert, q } from "./db";

export interface Message { title: string; message: string; type: "info" | "success" | "warning" | "error"; link?: string }

export const notify = (userId: string, message: Message) => insert("notifications", { userId, ...message });

export const notifyAdmins = ({ title, message, type, link }: Message) =>
  q(
    `INSERT INTO notifications ("userId", title, message, type, link)
     SELECT "userId", $1, $2, $3, $4 FROM "userProfiles"
     WHERE status = 'approved' AND role IN ('admin', 'super_admin')`,
    [title, message, type, link ?? null],
  );
