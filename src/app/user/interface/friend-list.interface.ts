import { Types } from "mongoose";

export interface IFreiendList{
    userId:string | Types.ObjectId;
    friendID:string | Types.ObjectId;
    createdAt?:Date
}