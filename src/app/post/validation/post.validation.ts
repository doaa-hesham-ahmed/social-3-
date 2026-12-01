import { z } from "zod";
import { objectIdSchema } from "../../../lib/validation/validate";

const content = z
    .string()
    .trim()
    .min(1, "Content cannot be empty")
    .max(200, "Content must be at most 200 characters");

export const postIdParamSchema = z.strictObject({
    id: objectIdSchema("post ID"),
});

export const createPostSchema = z.strictObject({
    content,
    allowsComments: z.boolean().optional(),
});

export const updatePostSchema = z
    .strictObject({
        content: content.optional(),
        allowsComments: z.boolean().optional(),
    })
    .refine((data) => data.content !== undefined || data.allowsComments !== undefined, {
        message: "At least one field (content, allowsComments) is required",
    });
