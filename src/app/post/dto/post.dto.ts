import { z } from "zod";
import { createPostSchema, updatePostSchema } from "../validation/post.validation";

export type CreatePostDto = z.infer<typeof createPostSchema>;
export type UpdatePostDto = z.infer<typeof updatePostSchema>;
