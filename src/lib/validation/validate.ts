import { NextFunction, Request, Response } from "express";
import { Types } from "mongoose";
import { z } from "zod";
import { AppError } from "../error/error";

export interface ValidationSchemas {
    body?: z.ZodType;
    params?: z.ZodType;
    query?: z.ZodType;
}

/**
 * Reusable Zod schema for validating MongoDB ObjectId strings.
 */
export const objectIdSchema = (label = "ID") =>
    z.string().trim().refine((val) => Types.ObjectId.isValid(val), {
        message: `Invalid ${label}`,
    });

/**
 * Validates a value against a Zod schema and returns typed data.
 */
export function validateBody<T>(schema: z.ZodType<T>, body: unknown): T {
    const result = schema.safeParse(body);

    if (!result.success) {
        const errMessages = result.error.issues.map((issue) => {
            const field = issue.path.length > 0 ? issue.path.join(".") : "body";
            return `${field}: ${issue.message}`;
        });
        throw new AppError(errMessages.join(", "), 400);
    }

    return result.data;
}

/**
 * Express middleware that validates req.body (when passed a Zod schema)
 * or { body, params, query } (when passed a ValidationSchemas map).
 */
export function validate(schemaOrSchemas: z.ZodType | ValidationSchemas) {
    const schemas: ValidationSchemas =
        schemaOrSchemas instanceof z.ZodType ? { body: schemaOrSchemas } : schemaOrSchemas;

    return (req: Request, _res: Response, next: NextFunction) => {
        try {
            if (schemas.params) {
                validateBody(schemas.params, req.params);
            }
            if (schemas.query) {
                validateBody(schemas.query, req.query);
            }
            if (schemas.body) {
                req.body = validateBody(schemas.body, req.body);
            }
            next();
        } catch (error) {
            next(error);
        }
    };
}

/**
 * Ensures the given string is a valid MongoDB ObjectId.
 */
export function assertValidObjectId(id: string, error: AppError): void {
    if (!Types.ObjectId.isValid(id)) {
        throw error;
    }
}
