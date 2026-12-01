import { Router } from "express";
import { authGuard } from "../../lib/auth/guard";
import container from "../../lib/di/container";
import { TOKENS } from "../../lib/di/token";
import { validate } from "../../lib/validation/validate";
import { CommentController } from "./controller/comment.controller";
import {
    commentIdParamSchema,
    commentPostIdParamSchema,
    createCommentSchema,
    updateCommentSchema,
} from "./validation/comment.validation";

const commentController = container.resolve<CommentController>(TOKENS.CommentController);
export const commentRouter = Router();

commentRouter.use(authGuard);

commentRouter.post(
    "/post/:postId",
    validate({ params: commentPostIdParamSchema, body: createCommentSchema }),
    commentController.createComment
);
commentRouter.get(
    "/post/:postId",
    validate({ params: commentPostIdParamSchema }),
    commentController.getPostComments
);
commentRouter.get("/:id", validate({ params: commentIdParamSchema }), commentController.getSingleComment);
commentRouter.patch(
    "/:id",
    validate({ params: commentIdParamSchema, body: updateCommentSchema }),
    commentController.updateComment
);
commentRouter.delete("/:id", validate({ params: commentIdParamSchema }), commentController.deleteComment);
