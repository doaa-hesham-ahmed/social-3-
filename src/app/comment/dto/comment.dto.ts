import { z } from "zod";
import { createCommentSchema, updateCommentSchema } from "../validation/comment.validation";

export type CreateCommentDto = z.infer<typeof createCommentSchema>;
export type UpdateCommentDto = z.infer<typeof updateCommentSchema>;
