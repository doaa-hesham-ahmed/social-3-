import {Router} from "express";
import { uploadSingleFile} from "../../lib/media/multer";
import container from '../../lib/di/container';
import { TOKENS } from "../../lib/di/token";
import { UserController } from "./controller/user.controller";
import { authGuard } from './../../lib/auth/guard';

const userController:UserController = container.resolve(TOKENS.UserController)

export const userRouter = Router();

userRouter.post('/upload-profile-pic',uploadSingleFile('pp'),userController.uploadProfilePicture);
userRouter.post('/get-presigned-url',userController.generatePresignedUrl);
userRouter.delete('/delete-profile-pic',userController.deleteProfilePicture);
userRouter.get('/get-profile-pic',userController.getProfilePicture);
userRouter.post('/create-friend-request',authGuard,userController.createFriendRequest);
userRouter.post('/accept-friend-request/:requestId',authGuard,userController.acceptRequest);
userRouter.post('/decline-friend-request/:requestId',authGuard,userController.declineRequest);
userRouter.post('/block-friend-request',authGuard,userController.BlockRequest);