import {Router} from 'express';
import {authRouter} from "./app/auth/route";
import {postRouter} from "./app/post/route";
import {commentRouter} from "./app/comment/route";
import { userRouter } from './app/user/route';

export const router = Router();

router.use('/auth', authRouter);
router.use ('/user',userRouter);
router.use('/comment', commentRouter);
router.use('/post', postRouter);