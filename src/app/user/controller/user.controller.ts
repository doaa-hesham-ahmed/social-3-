import { Request, Response, NextFunction } from "express";
import { UserService } from "../service/user.service";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../lib/di/token";

@injectable()
export class UserController {
      
    constructor(@inject(TOKENS.UserService) private readonly userService:UserService){

    }

    uploadProfilePicture = async (req: Request, res: Response, next: NextFunction) => {
        try {
            await this.userService.uploadProfilePicture( req.file as Express.Multer.File,req.user?.id);
            res.json({
                message: "Profile picture Uploaded",
                success: true,
            });
        } catch (error) {
            next(error);
        }
    };

    generatePresignedUrl = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { fileName, contentType } = req.body;

            const url = await this.userService.generatePresignedUrl(
                { mimetype: contentType, originalname: fileName } as Express.Multer.File,req.user?.id);

            res.json({
                message: "OK",
                success: true,
                data: url,
            });
        } catch (error) {
            next(error);
        }
    };

    deleteProfilePicture = async (req: Request, res: Response, next: NextFunction) => {
        try {
            await this.userService.deletedProfilePicture(req.user?.id);

            res.json({
                message: "Profile picture deleted successfully",
                success: true,
            });
        } catch (error) {
            next(error);
        }
    };

    getProfilePicture = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const profilePicture = await this.userService.getProfilePicture(req.user?.id);

            res.json({
                message: "OK",
                success: true,
                data: profilePicture,
            });
        } catch (error) {
            next(error);
        }
    };

    createFriendRequest = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const {receiverId} = req.body;
            const userId = req.user?.sub;
            const friendRequest = await this.userService.createFriendRequest(userId as string,receiverId);

            res.json({
                message: "created friend request",
                success: true,
                data: friendRequest,
            });
        } catch (error) {
            next(error);
        }
    }; 
    acceptRequest = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const {requestId} = req.params;
            const userId = req.user?.sub;
            const acceptRequest = await this.userService.acceptRequest(userId as string,requestId as string);

            res.json({
                message: "accepted the friend request",
                success: true,
                data: acceptRequest,
            });
        } catch (error) {
            next(error);
        }
    };  
    declineRequest = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const {requestId} = req.params;
            const userId = req.user?.sub;
            const acceptRequest = await this.userService.declineRequest(userId as string,requestId as string);

            res.json({
                message: "user decline the request",
                success: true,
                data: acceptRequest,
            });
        } catch (error) {
            next(error);
        }
    }; 
    BlockRequest = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const {blockedUserId} = req.body;
            const userId = req.user?.sub;
            const friendRequest = await this.userService.BlockRequest(userId as string,blockedUserId as string);

            res.json({
                message: "blocked friend request",
                success: true,
                data: friendRequest,
            });
        } catch (error) {
            next(error);
        }
    };  
}
