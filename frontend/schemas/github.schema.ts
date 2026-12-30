import { z } from "zod";

export const simulateWebhookSchema = z.object({
  event_type: z.enum(["push", "pull_request"]),
  branch: z.string().trim().min(1, "Branch name is required."),
  title: z
    .string()
    .trim()
    .min(1, "Event message is required.")
    .min(3, "Message must be at least 3 characters."),
});

export type SimulateWebhookFormValues = z.infer<typeof simulateWebhookSchema>;
