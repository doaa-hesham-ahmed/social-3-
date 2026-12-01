import { z } from "zod";
import { objectIdSchema } from "../../../lib/validation/validate";

const content = z
    .string()
    .trim()
    .min(1, "Content cannot be empty")
    .max(200, "Content must be at most 200 characters");

export const commentPostIdParamSchema = z.strictObject({
    postId: objectIdSchema("post ID"),
});

export const commentIdParamSchema = z.strictObject({
    id: objectIdSchema("comment ID"),
});

export const createCommentSchema = z.strictObject({
    content,
    parentId: objectIdSchema("parent comment ID").optional(),
});

export const updateCommentSchema = z.strictObject({
    content,
});
