import {ICloudProvider} from "../../../pkg/cloud/cloud.interface";
import { UserRepository } from "../repository/user.repository";
import { AppError } from "../../../lib/error/error";
import { inject, injectable } from "tsyringe";
import { TOKENS } from "../../../lib/di/token";
import { FriendRequestRepository } from "../repository/request.repository";
import { FriendListRepository } from "../repository/friend.repository";
import { BlockListRepository } from "../repository/block.repository";
import { cacheProvider } from './../../../lib/cache/init';
import { ICachProvider } from "../../../pkg/cache/cach.interface";
@injectable()
export class UserService{

    constructor(@inject(TOKENS.UserRepository) private readonly userRepository:UserRepository,
                @inject(TOKENS.CloudProvider) private readonly cloudProvider:ICloudProvider,
                @inject(TOKENS.FriendRequestRepository) private readonly friendRequestRepository:FriendRequestRepository,
                @inject(TOKENS.FriendListRepository) private readonly friendListRepository:FriendListRepository,
                @inject(TOKENS.BlockListRepository) private readonly blockListRepository:BlockListRepository,
                @inject(TOKENS.CacheProvider) private readonly cacheProvider:ICachProvider,
               ){

    }
    uploadProfilePicture=async (file:Express.Multer.File,userId:string)=>{
       const key = await this.cloudProvider.uploadFile(file ,`users ${userId}`);
       await this.userRepository.update({_id:userId},{profilePicturePath:key});
       return key;
    }
    generatePresignedUrl=async (file:Partial<Express.Multer.File>,userId:string)=>{
       return await this.cloudProvider.generatePresignedUrl(file ,`users ${userId}`);
    }
    deletedProfilePicture = async (userId: string) => {
    const user = await this.userRepository.findById(userId);
    if (!user?.profilePicturePath) throw new AppError("Profile picture not found", 404);
    await this.cloudProvider.deleteFile(user.profilePicturePath);

    await this.userRepository.update({ _id: userId },{profilePicturePath:null });
   };
   getProfilePicture = async (userId: string) => {
    const user = await this.userRepository.findById(userId);
    if (!user?.profilePicturePath) throw new AppError("Profile picture not found", 404);
    return user.profilePicturePath;
    };
   createFriendRequest = async (userId: string , receiverId: string)=>{
      if(userId === receiverId) throw new AppError("can not send friend request your self",400);
      
     //check if user already friend
     const key = `friends:${userId}`;
     const isFriend = await this.cacheProvider.sIsMember(key,receiverId);
     if(isFriend) throw new AppError("already friends",400);
     
     //Block user
     const isBlocked = await this.blockListRepository.findOne({
      $or:[
         {userId:userId,blockedUserId:receiverId},
         {userId:receiverId,blockedUserId:userId}
      ]
     }
     )
     if(isBlocked) throw new AppError("User is Blocked",403);
     //check if send request or not
     const existRequest = await this.friendRequestRepository.findOne({
      $or:[
         {senderId:userId,receiverId:receiverId},
         {senderId:receiverId,receiverId:userId}
      ]
     })
     if(existRequest) throw new AppError("friend request already send",400);
      
     await this.friendRequestRepository.create({
      senderId:userId,
      receiverId:receiverId
     })
   };
   acceptRequest = async (userId: string , requestId: string)=>{
      //get req from DB
      const friendRequest = await this.friendRequestRepository.findOne({_id:requestId});
      if(!friendRequest) throw new AppError(" friend is not found ",404);
      //check receiverId
     if(friendRequest.receiverId.toString() !== userId) throw new AppError(" not allowed to accept friend request ",403);
      //remove req from requestlist 
       await this.friendRequestRepository.delete({_id:requestId})
      //add user into friendlist
      await this.friendListRepository.create({userId:userId,friendID:friendRequest.senderId})
      //udate cache
      const key1 = `friends:${userId}`;
      const key2 = `friends:${friendRequest.senderId}`;
      await this.cacheProvider.sAdd(key1,friendRequest.senderId.toString());
      await this.cacheProvider.sAdd(key2,userId)
   }
   declineRequest = async (userId: string , requestId: string)=>{
       //get req from DB
      const friendRequest = await this.friendRequestRepository.findOne({_id:requestId});
      if(!friendRequest) throw new AppError(" friend is not found ",404);
      //check receiverId
     if(friendRequest.receiverId.toString() !== userId) throw new AppError(" not allowed to accept friend request ",403);
      //remove req from requestlist 
       await this.friendRequestRepository.delete({_id:requestId})

   }
      BlockRequest = async (userId: string , blockedUserId: string)=>{
       //block req
       await this.blockListRepository.findOne({_id:blockedUserId});
      //delete req from friend list
       await this.friendListRepository.delete({userId:userId,blockedUserId:blockedUserId});
      //delete req from cache
      const key1 = `friend:${userId}`,
      const key2 = `friend:${blockedUserId}`
       await this.cacheProvider.sRem(key1,blockedUserId);
       await this.cacheProvider.sRem(key2,userId);

   }
}