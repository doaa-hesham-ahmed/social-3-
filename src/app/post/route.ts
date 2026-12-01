import { Router } from "express";
import { authGuard } from "../../lib/auth/guard";
import container from "../../lib/di/container";
import { TOKENS } from "../../lib/di/token";
import { validate } from "../../lib/validation/validate";
import { PostController } from "./controller/post.controller";
import { createPostSchema, postIdParamSchema, updatePostSchema } from "./validation/post.validation";

const postController = container.resolve<PostController>(TOKENS.PostController);
export const postRouter = Router();

postRouter.use(authGuard);

postRouter.post("/", validate(createPostSchema), postController.createPost);
postRouter.get("/", postController.getAllPosts);
postRouter.get("/:id", validate({ params: postIdParamSchema }), postController.getSinglePost);
postRouter.patch("/:id", validate({ params: postIdParamSchema, body: updatePostSchema }), postController.updatePost);
postRouter.delete("/:id", validate({ params: postIdParamSchema }), postController.deletePost);
