import { z } from "zod";

export const sprintFormSchema = z
  .object({
    project_id: z.string(),
    name: z.string().trim().min(1, "Sprint name is required."),
    goal: z.string(),
    start_date: z.string(),
    end_date: z.string(),
  })
  .refine(
    (data) =>
      !data.start_date || !data.end_date || data.end_date >= data.start_date,
    {
      message: "End date cannot be earlier than start date.",
      path: ["end_date"],
    },
  );

export type SprintFormValues = z.infer<typeof sprintFormSchema>;
