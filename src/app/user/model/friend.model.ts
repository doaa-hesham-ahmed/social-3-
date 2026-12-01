import { model, Schema } from "mongoose";
import { IFreiendList } from "../interface/friend-list.interface";


const schema = new Schema<IFreiendList> ({
    userId:{
      type:Schema.Types.ObjectId,
      ref:'User',
      required:true
    },
    friendID:{
      type:Schema.Types.ObjectId,
      ref:'User',
      required:true
    }
},
{
  timestamps:{
   createdAt:true
  }
});
export const FriendList = model<IFreiendList>("FriendList",schema);